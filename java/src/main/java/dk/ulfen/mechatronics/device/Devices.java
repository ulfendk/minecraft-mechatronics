package dk.ulfen.mechatronics.device;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import com.google.gson.JsonElement;
import com.mojang.math.Transformation;
import dk.ulfen.mechatronics.ModRegistry;
import dk.ulfen.mechatronics.block.RodBlock;
import dk.ulfen.mechatronics.block.SensorBlock;
import dk.ulfen.mechatronics.mixin.BlockDisplayAccessor;
import dk.ulfen.mechatronics.mixin.DisplayAccessor;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Brightness;
import net.minecraft.world.entity.Display;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntitySpawnReason;
import net.minecraft.world.entity.EntityTypes;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;
import org.joml.Quaternionf;
import org.joml.Vector3f;
import org.jspecify.annotations.Nullable;

/**
 * Every device, every tick: redstone in, sensors looking around, controllers running their
 * programs, and actuators moving a step every STEP_TICKS ticks. The rules are the same as the
 * Bedrock scripts (scripts/devices.js and motion.js); the difference is how a part looks while
 * it moves: here its blocks are block displays that glide smoothly, and they turn back into
 * real blocks when it stops.
 */
public final class Devices {
	private Devices() {}

	public static final String DISPLAY_TAG = "mechatronics_part";

	/** What does not need to survive a restart. */
	static final class Live {
		final Set<UUID> bitten = new HashSet<>();
		int[] run; // {step, wait} of a controller program, or null
		final List<long[]> pending = new ArrayList<>(); // {at tick, index into links}
		final List<String> pendingKeys = new ArrayList<>();
		boolean wasMoving;
		final List<Display.BlockDisplay> displays = new ArrayList<>();
		final Map<UUID, double[]> riders = new HashMap<>(); // entity -> offset from the centre at riderPose
		double riderPose, from, to;
		long stepTick;
	}

	private static final Map<String, Live> LIVE = new HashMap<>();
	private static long tick;

	private static Live live(String key) {
		return LIVE.computeIfAbsent(key, k -> new Live());
	}

	// ------------------------------------------------------------------ keys and records

	public static String key(Level level, BlockPos pos) {
		return level.dimension().identifier() + "|" + pos.getX() + "|" + pos.getY() + "|" + pos.getZ();
	}

	public static BlockPos posOf(String key) {
		String[] p = key.split("\\|");
		return new BlockPos(Integer.parseInt(p[1]), Integer.parseInt(p[2]), Integer.parseInt(p[3]));
	}

	public static @Nullable ServerLevel levelOf(MinecraftServer server, String key) {
		String dim = key.substring(0, key.indexOf('|'));
		return server.getLevel(ResourceKey.create(Registries.DIMENSION, Identifier.parse(dim)));
	}

	public static @Nullable Device get(MinecraftServer server, String key) {
		return DeviceData.of(server).get(key);
	}

	public static void touch(MinecraftServer server) {
		DeviceData.of(server).setDirty();
	}

	/** The kind of device a block is, or null. */
	public static @Nullable String kindOf(BlockState state) {
		return ModRegistry.DEVICE_KINDS.get(state.getBlock());
	}

	/** The record for the device block at pos, created if it is missing. */
	public static @Nullable Device at(ServerLevel level, BlockPos pos) {
		BlockState state = level.getBlockState(pos);
		String kind = kindOf(state);
		if (kind == null) return null;
		DeviceData data = DeviceData.of(level.getServer());
		String key = key(level, pos);
		Device d = data.get(key);
		if (d == null || !d.k.equals(kind)) {
			String front = state.hasProperty(BlockStateProperties.FACING) ? state.getValue(BlockStateProperties.FACING).getName() : "up";
			d = new Device(kind, front);
			data.put(key, d);
		}
		return d;
	}

	public static boolean movingAllowed(ServerLevel level) {
		return level.getGameRules().get(ModRegistry.MOVING_RULE);
	}

	public static boolean biteAllowed(ServerLevel level) {
		return level.getGameRules().get(ModRegistry.BITE_RULE);
	}

	public static boolean isMoving(Device d) {
		return d.actuator() && !d.stuck && Math.abs(Pose.target(d) - d.pose) > 1e-9;
	}

	public static void setActive(MinecraftServer server, Device d, boolean on) {
		if (d.active == on && !d.stuck) return;
		d.active = on;
		d.stuck = false;
		touch(server);
	}

	/** Starts a controller's program, or for "loop" starts (on = true), stops (false) or toggles (null) it. */
	public static void trigger(String key, Device d, @Nullable Boolean on) {
		Live s = live(key);
		if (d.str("program").equals("loop")) {
			boolean run = on != null ? on : s.run == null;
			s.run = run ? new int[] {0, -1} : null;
			return;
		}
		if (Boolean.FALSE.equals(on) || s.run != null) return;
		s.run = new int[] {0, -1};
	}

	public static boolean canLink(Device source, Device target) {
		if (source.k.equals("controller")) return target.actuator();
		if (source.k.equals("sensor")) return target.actuator() || target.k.equals("controller");
		return false;
	}

	public static boolean inLinkRange(String a, String b) {
		return a.substring(0, a.indexOf('|')).equals(b.substring(0, b.indexOf('|')))
			&& Math.sqrt(posOf(a).distSqr(posOf(b))) <= Rules.LINK_RANGE;
	}

	// ------------------------------------------------------------------ the tick

	public static void tick(MinecraftServer server) {
		tick++;
		DeviceData data = DeviceData.of(server);
		// Riders move every tick, following the displays.
		for (var e : LIVE.entrySet()) moveRiders(server, e.getKey(), e.getValue());
		if (tick % Rules.STEP_TICKS != 0) return;
		Muncher.tick(server, (int) tick);
		for (String key : new ArrayList<>(data.all().keySet())) {
			Device d = data.get(key);
			ServerLevel level = levelOf(server, key);
			if (level == null || d == null) continue;
			BlockPos pos = posOf(key);
			if (!level.isLoaded(pos)) continue;
			BlockState state = level.getBlockState(pos);
			if (!d.k.equals(kindOf(state))) {
				// The device block is gone: its part stays where it is, as ordinary blocks.
				Live s = LIVE.remove(key);
				if (d.loose) settle(level, pos, d, s != null ? s : new Live());
				data.remove(key);
				continue;
			}
			boolean powered = level.hasNeighborSignal(pos);
			if (powered != d.powered) {
				d.powered = powered;
				data.setDirty();
				if (d.actuator()) setActive(server, d, powered);
				else if (d.k.equals("controller")) {
					if (d.str("program").equals("loop")) trigger(key, d, powered);
					else if (powered) trigger(key, d, null);
				}
			}
			switch (d.k) {
				case "sensor" -> stepSensor(level, pos, key, d, state);
				case "controller" -> stepController(server, key, d);
				default -> stepActuator(level, pos, key, d);
			}
		}
	}

	private static List<Map.Entry<String, Device>> linked(MinecraftServer server, Device d) {
		List<Map.Entry<String, Device>> out = new ArrayList<>();
		DeviceData data = DeviceData.of(server);
		d.links.removeIf(k -> data.get(k) == null);
		for (String k : d.links) out.add(Map.entry(k, data.get(k)));
		return out;
	}

	private static void stepSensor(ServerLevel level, BlockPos pos, String key, Device d, BlockState state) {
		double range = d.i("range");
		String target = d.str("target");
		Vec3 c = Vec3.atCenterOf(pos);
		boolean seen = !level.getEntitiesOfClass(LivingEntity.class, new AABB(pos).inflate(range), e -> {
			if (!e.isAlive() || e.distanceToSqr(c) > range * range) return false;
			boolean player = e instanceof Player;
			if (player && e.isSpectator()) return false;
			return target.equals("all") || target.equals("players") == player;
		}).isEmpty();
		if (seen == d.seen) return;
		d.seen = seen;
		touch(level.getServer());
		if (state.hasProperty(SensorBlock.POWERED)) level.setBlock(pos, state.setValue(SensorBlock.POWERED, seen), Block.UPDATE_ALL);
		for (var e : linked(level.getServer(), d)) {
			Device t = e.getValue();
			if (t.k.equals("controller")) {
				if (t.str("program").equals("loop")) trigger(e.getKey(), t, seen);
				else if (seen) trigger(e.getKey(), t, null);
			} else if (t.actuator()) setActive(level.getServer(), t, seen);
		}
	}

	private static void stepController(MinecraftServer server, String key, Device d) {
		Live s = live(key);
		DeviceData data = DeviceData.of(server);
		for (int i = s.pending.size() - 1; i >= 0; i--) {
			if (s.pending.get(i)[0] > tick) continue;
			Device t = data.get(s.pendingKeys.get(i));
			if (t != null) setActive(server, t, !t.active);
			s.pending.remove(i);
			s.pendingKeys.remove(i);
		}
		if (s.run == null) return;
		List<String> steps = Rules.PROGRAMS.getOrDefault(d.str("program"), Rules.PROGRAMS.get("toggle"));
		List<Map.Entry<String, Device>> targets = linked(server, d).stream().filter(e -> e.getValue().actuator()).toList();
		if (s.run[0] >= steps.size()) {
			if (d.str("program").equals("loop")) s.run[0] = 0;
			else {
				s.run = null;
				return;
			}
		}
		if (steps.get(s.run[0]).equals("T")) {
			for (int n = 0; n < targets.size(); n++) {
				s.pending.add(new long[] {tick + (long) n * d.i("stagger")});
				s.pendingKeys.add(targets.get(n).getKey());
			}
			s.run[0]++;
		} else {
			if (!s.pending.isEmpty() || targets.stream().anyMatch(e -> isMoving(e.getValue()))) return;
			if (s.run[1] < 0) s.run[1] = d.i("wait");
			s.run[1] -= Rules.STEP_TICKS;
			if (s.run[1] < 0) {
				s.run[1] = -1;
				s.run[0]++;
			}
		}
	}

	/** Tells players near a device something (action bar). */
	private static void tell(ServerLevel level, BlockPos pos, String key, Object... args) {
		for (Player p : level.players()) {
			if (p.distanceToSqr(Vec3.atCenterOf(pos)) < 24 * 24) p.sendOverlayMessage(Component.translatable(key, args));
		}
	}

	// ------------------------------------------------------------------ actuators

	private static void stepActuator(ServerLevel level, BlockPos pos, String key, Device d) {
		Live s = live(key);
		if (d.stuck) return;
		double target = Pose.target(d);
		if (Math.abs(target - d.pose) < 1e-9) {
			if (s.wasMoving || d.loose) {
				settle(level, pos, d, s);
				s.wasMoving = false;
				s.bitten.clear();
				level.playSound(null, pos, d.pose == 0 ? SoundEvents.PISTON_CONTRACT : SoundEvents.PISTON_EXTEND, SoundSource.BLOCKS, 0.5F, 1.4F);
			}
			if (d.pose == 0 && d.part != null) {
				d.part = null; // back at rest: ordinary blocks again
				touch(level.getServer());
			}
			return;
		}
		if (!movingAllowed(level)) {
			if (d.loose) settle(level, pos, d, s);
			return;
		}
		if (d.part == null) {
			List<Device.Part> part = Motion.assemble(level, pos, d);
			if (part == null) {
				d.active = false;
				touch(level.getServer());
				tell(level, pos, "mechatronics.too_big", Rules.MAX_PART);
				return;
			}
			d.part = new ArrayList<>(part);
		}
		double from = d.pose, to = Pose.next(d);
		if (!d.loose || s.displays.isEmpty()) lift(level, pos, d, s, from);

		Pose.Layout before = Pose.layout(d, from), after = Pose.layout(d, to);
		Set<BlockPos> beforeCells = cells(pos, before), afterCells = cells(pos, after);
		for (BlockPos c : afterCells) {
			if (beforeCells.contains(c)) continue;
			if (!Motion.replaceable(level, c)) {
				settle(level, pos, d, s);
				d.stuck = true;
				touch(level.getServer());
				level.playSound(null, pos, SoundEvents.ANVIL_LAND, SoundSource.BLOCKS, 0.4F, 1.6F);
				tell(level, pos, "mechatronics.blocked");
				return;
			}
		}
		showDisplays(d, s, to);
		updateRods(level, pos, d, before, after);
		pushAndBite(level, pos, d, s, beforeCells, afterCells, Math.abs(to) < Math.abs(from));
		if (!s.wasMoving) {
			s.wasMoving = true;
			level.playSound(null, pos, SoundEvents.PISTON_EXTEND, SoundSource.BLOCKS, 0.4F, d.rotary() ? 0.7F : 1F);
		}
		s.from = from;
		s.to = to;
		s.stepTick = tick;
		d.pose = to;
		touch(level.getServer());
	}

	private static Set<BlockPos> cells(BlockPos pos, Pose.Layout l) {
		Set<BlockPos> out = new HashSet<>();
		for (int[] b : l.blocks()) out.add(pos.offset(b[1], b[2], b[3]));
		for (int[] r : l.rods()) out.add(pos.offset(r[0], r[1], r[2]));
		return out;
	}

	/** The block of part entry i as it stands at a pose (turned at whole quarter turns). */
	private static BlockState stateAt(Device d, Device.Part p, double pose) {
		return d.rotary() ? Motion.turn(p.state(), d.f, Pose.quarterTurns(d, pose)) : p.state();
	}

	/** Takes the part's blocks out of the world and shows them as block displays instead. */
	private static void lift(ServerLevel level, BlockPos pos, Device d, Live s, double pose) {
		killDisplays(level, pos, s);
		if (d.loose) sweep(level, pos, reach(Pose.layout(d, pose)) + 2); // displays from before a reload
		Pose.Layout l = Pose.layout(d, pose);
		for (int[] b : l.blocks()) {
			BlockPos c = pos.offset(b[1], b[2], b[3]);
			Device.Part p = d.part.get(b[0]);
			BlockState there = level.getBlockState(c);
			if (!d.loose && !there.is(p.state().getBlock())) {
				// Broken or replaced while it was away from rest: no longer part of it.
				d.part.set(b[0], null);
				continue;
			}
			if (!d.loose) level.setBlock(c, Blocks.AIR.defaultBlockState(), Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE | Block.UPDATE_SUPPRESS_DROPS);
		}
		// Who is standing on it rides along.
		s.riders.clear();
		Set<BlockPos> cells = cells(pos, l);
		Vec3 centre = Vec3.atCenterOf(pos);
		AABB area = new AABB(pos).inflate(reach(l) + 2);
		for (Entity e : level.getEntitiesOfClass(Entity.class, area, e -> !(e instanceof Display) && !(e instanceof ItemEntity) && !e.isPassenger())) {
			BlockPos under = BlockPos.containing(e.getX(), e.getY() - 0.05, e.getZ());
			BlockPos feet = BlockPos.containing(e.getX(), e.getY() + 0.1, e.getZ());
			if (cells.contains(under) && !cells.contains(feet)) s.riders.put(e.getUUID(), new double[] {e.getX() - centre.x, e.getY() - centre.y, e.getZ() - centre.z});
		}
		s.riderPose = pose;
		s.from = s.to = pose;
		Brightness light = lightAround(level, pos);
		for (int i = 0; i < d.part.size(); i++) {
			Device.Part p = d.part.get(i);
			if (p == null) continue;
			Display.BlockDisplay display = EntityTypes.BLOCK_DISPLAY.create(level, EntitySpawnReason.TRIGGERED);
			if (display == null) continue;
			((BlockDisplayAccessor) display).mechatronics$setBlockState(p.state());
			((DisplayAccessor) display).mechatronics$setBrightnessOverride(light);
			((DisplayAccessor) display).mechatronics$setTransformation(transformation(d, p, pose));
			display.addTag(DISPLAY_TAG);
			display.setPos(centre);
			level.addFreshEntity(display);
			s.displays.add(display);
		}
		d.loose = true;
	}

	private static Brightness lightAround(ServerLevel level, BlockPos pos) {
		int block = 0, sky = 0;
		for (Direction dir : Direction.values()) {
			block = Math.max(block, level.getBrightness(LightLayer.BLOCK, pos.relative(dir)));
			sky = Math.max(sky, level.getBrightness(LightLayer.SKY, pos.relative(dir)));
		}
		return new Brightness(block, sky);
	}

	private static double reach(Pose.Layout l) {
		double r = 1;
		for (int[] b : l.blocks()) r = Math.max(r, Math.max(Math.abs(b[1]), Math.max(Math.abs(b[2]), Math.abs(b[3]))));
		for (int[] b : l.rods()) r = Math.max(r, Math.max(Math.abs(b[0]), Math.max(Math.abs(b[1]), Math.abs(b[2]))));
		return r;
	}

	/** Where a block display sits at a pose: the block's offset moved like the part, about the device's centre. */
	private static Transformation transformation(Device d, Device.Part p, double pose) {
		double[] corner = {p.x() - 0.5, p.y() - 0.5, p.z() - 0.5};
		if (d.rotary()) {
			double a = Pose.signedAngle(d, pose);
			double[] t = Pose.rotate(corner, d.f, a);
			int[] ax = Pose.dir(d.f);
			Quaternionf q = new Quaternionf().rotateAxis((float) Math.toRadians(a), ax[0], ax[1], ax[2]);
			return new Transformation(new Vector3f((float) t[0], (float) t[1], (float) t[2]), q, new Vector3f(1, 1, 1), new Quaternionf());
		}
		int[] f = Pose.dir(d.f);
		return new Transformation(new Vector3f((float) (corner[0] + f[0] * pose), (float) (corner[1] + f[1] * pose), (float) (corner[2] + f[2] * pose)),
			new Quaternionf(), new Vector3f(1, 1, 1), new Quaternionf());
	}

	private static void showDisplays(Device d, Live s, double pose) {
		int n = 0;
		for (Device.Part p : d.part) {
			if (p == null) continue;
			if (n >= s.displays.size()) break;
			Display.BlockDisplay display = s.displays.get(n++);
			DisplayAccessor a = (DisplayAccessor) display;
			a.mechatronics$setTransformation(transformation(d, p, pose));
			a.mechatronics$setTransformationInterpolationDuration(Rules.STEP_TICKS);
			a.mechatronics$setTransformationInterpolationDelay(0);
		}
	}

	private static void updateRods(ServerLevel level, BlockPos pos, Device d, Pose.Layout before, Pose.Layout after) {
		if (d.rotary()) return;
		Set<BlockPos> keep = new HashSet<>();
		Direction.Axis axis = Direction.byName(d.f).getAxis();
		for (int[] r : after.rods()) {
			BlockPos c = pos.offset(r[0], r[1], r[2]);
			keep.add(c);
			if (!level.getBlockState(c).is(ModRegistry.ROD)) level.setBlock(c, ModRegistry.ROD.defaultBlockState().setValue(RodBlock.AXIS, axis), Block.UPDATE_ALL);
		}
		for (int[] r : before.rods()) {
			BlockPos c = pos.offset(r[0], r[1], r[2]);
			if (!keep.contains(c) && level.getBlockState(c).is(ModRegistry.ROD)) level.setBlock(c, Blocks.AIR.defaultBlockState(), Block.UPDATE_ALL);
		}
	}

	/** Puts the part down as real blocks at its current pose and removes the displays. */
	public static void settle(ServerLevel level, BlockPos pos, Device d, Live s) {
		killDisplays(level, pos, s);
		s.riders.clear();
		if (!d.loose || d.part == null) {
			d.loose = false;
			return;
		}
		for (int[] b : Pose.layout(d, d.pose).blocks()) {
			Device.Part p = d.part.get(b[0]);
			BlockPos c = pos.offset(b[1], b[2], b[3]);
			BlockState state = stateAt(d, p, d.pose);
			if (Motion.replaceable(level, c)) level.setBlock(c, state, Block.UPDATE_ALL);
			else Block.popResource(level, c, new ItemStack(state.getBlock()));
		}
		d.loose = false;
		touch(level.getServer());
	}

	private static void killDisplays(ServerLevel level, BlockPos pos, Live s) {
		for (Display.BlockDisplay display : s.displays) display.discard();
		s.displays.clear();
	}

	/** Removes block displays left over from before a restart or crash, near a device. */
	public static void sweep(ServerLevel level, BlockPos pos, double radius) {
		for (Display.BlockDisplay d : level.getEntitiesOfClass(Display.BlockDisplay.class, new AABB(pos).inflate(radius), e -> e.entityTags().contains(DISPLAY_TAG))) d.discard();
	}

	private static void moveRiders(MinecraftServer server, String key, Live s) {
		if (s.riders.isEmpty()) return;
		Device d = get(server, key);
		ServerLevel level = levelOf(server, key);
		if (d == null || level == null) return;
		double t = Math.min(1, (tick - s.stepTick) / (double) Rules.STEP_TICKS);
		double pose = s.from + (s.to - s.from) * t;
		Vec3 centre = Vec3.atCenterOf(posOf(key));
		var it = s.riders.entrySet().iterator();
		while (it.hasNext()) {
			var e = it.next();
			Entity entity = level.getEntity(e.getKey());
			if (entity == null || !entity.isAlive()) {
				it.remove();
				continue;
			}
			double[] p = d.rotary()
				? Pose.rotate(e.getValue(), d.f, Pose.signedAngle(d, pose) - Pose.signedAngle(d, s.riderPose))
				: Pose.movePoint(d, e.getValue(), pose - s.riderPose);
			Vec3 want = centre.add(p[0], p[1], p[2]);
			// Jumped off or walked away: let go.
			if (entity.position().distanceToSqr(want) > 2.5 * 2.5 && t > 0) {
				it.remove();
				continue;
			}
			entity.teleportTo(want.x, want.y, want.z);
			entity.setDeltaMovement(Vec3.ZERO);
			entity.resetFallDistance();
			entity.setOnGround(true);
		}
	}

	private static void pushAndBite(ServerLevel level, BlockPos pos, Device d, Live s, Set<BlockPos> before, Set<BlockPos> after, boolean closing) {
		if (after.isEmpty()) return;
		AABB area = new AABB(pos).inflate(reach(Pose.layout(d, d.pose)) + Math.max(4, Math.abs(Pose.target(d) == Double.POSITIVE_INFINITY ? 0 : Pose.target(d))) + 2);
		boolean bite = closing && biteAllowed(level);
		for (Entity e : level.getEntitiesOfClass(Entity.class, area, e -> !(e instanceof Display) && !(e instanceof ItemEntity) && !e.isPassenger())) {
			if (s.riders.containsKey(e.getUUID())) continue;
			AABB box = e.getBoundingBox();
			if (bite && e instanceof LivingEntity && !s.bitten.contains(e.getUUID()) && touches(box.inflate(0.5), after, before)) {
				s.bitten.add(e.getUUID());
				e.hurtServer(level, level.damageSources().generic(), Rules.BITE_DAMAGE);
			}
			if (touches(box, after, Set.of())) {
				int lift = 1;
				while (lift < 12 && touches(box.move(0, lift, 0), after, Set.of())) lift++;
				e.teleportTo(e.getX(), e.getY() + lift, e.getZ());
			}
		}
	}

	/** Does box overlap a cell in `cells` that is not in `except`? */
	private static boolean touches(AABB box, Set<BlockPos> cells, Set<BlockPos> except) {
		for (BlockPos c : BlockPos.betweenClosed(BlockPos.containing(box.minX, box.minY, box.minZ), BlockPos.containing(box.maxX - 1e-6, box.maxY - 1e-6, box.maxZ - 1e-6))) {
			if (cells.contains(c) && !except.contains(c)) return true;
		}
		return false;
	}

	/** Puts every moving part down as blocks (the server is stopping). */
	public static void settleAll(MinecraftServer server) {
		DeviceData data = DeviceData.of(server);
		for (var e : data.all().entrySet()) {
			Device d = e.getValue();
			if (!d.loose) continue;
			ServerLevel level = levelOf(server, e.getKey());
			if (level == null) continue;
			settle(level, posOf(e.getKey()), d, LIVE.getOrDefault(e.getKey(), new Live()));
		}
		LIVE.clear();
		data.setDirty();
	}

	/** After a crash or restart: parts that were moving have displays and no blocks. Put them down. */
	public static void recover(MinecraftServer server) {
		DeviceData data = DeviceData.of(server);
		for (var e : data.all().entrySet()) {
			Device d = e.getValue();
			if (!d.loose) continue;
			ServerLevel level = levelOf(server, e.getKey());
			if (level == null) continue;
			BlockPos pos = posOf(e.getKey());
			sweep(level, pos, reach(Pose.layout(d, d.pose)) + 20);
			settle(level, pos, d, new Live());
		}
	}

	public static void forget(String key) {
		LIVE.remove(key);
	}

	/** For tests: a setting value. */
	public static void set(Device d, String id, JsonElement v) {
		d.s.add(id, v);
	}
}
