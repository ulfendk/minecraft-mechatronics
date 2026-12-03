package dk.ulfen.mechatronics.test;

import java.util.ArrayList;
import java.util.List;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonPrimitive;
import dk.ulfen.mechatronics.ModRegistry;
import dk.ulfen.mechatronics.block.ActuatorBlock;
import dk.ulfen.mechatronics.device.Device;
import dk.ulfen.mechatronics.device.DeviceData;
import dk.ulfen.mechatronics.device.Devices;
import dk.ulfen.mechatronics.device.Kit;
import dk.ulfen.mechatronics.device.Pose;
import dk.ulfen.mechatronics.device.Rules;
import net.fabricmc.fabric.api.gametest.v1.GameTest;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.EntityTypes;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;

/**
 * Server-side checks run by `./gradlew runGameTest` (and in CI). The first scenarios are the same as
 * the Bedrock selftest (src/packs/behavior_pack/scripts/selftest.js), so both editions are held to
 * the same behaviour.
 */
public class MechatronicsGameTests {
	private static final String S = "mechatronics-test:empty_large";

	private static BlockPos put(GameTestHelper h, int x, int y, int z, BlockState state) {
		BlockPos p = h.absolutePos(new BlockPos(x, y, z));
		h.getLevel().setBlock(p, state, Block.UPDATE_ALL);
		return p;
	}

	private static BlockPos put(GameTestHelper h, int x, int y, int z, Block block) {
		return put(h, x, y, z, block.defaultBlockState());
	}

	private static BlockState actuator(Block b, Direction front) {
		return b.defaultBlockState().setValue(ActuatorBlock.FACING, front);
	}

	private static Device dev(GameTestHelper h, BlockPos abs) {
		return Devices.at(h.getLevel(), abs);
	}

	private static boolean is(GameTestHelper h, int x, int y, int z, Block b) {
		return h.getBlockState(new BlockPos(x, y, z)).is(b);
	}

	/** Pose.java puts every block where pose.mjs does (pose_fixtures.json, written by tools/java.mjs). */
	@GameTest
	public void poseMatchesJavaScript(GameTestHelper helper) {
		int n = 0;
		for (JsonElement el : Rules.read("/mechatronics/pose_fixtures.json").getAsJsonArray()) {
			JsonObject f = el.getAsJsonObject();
			Device d = new Device(f.get("k").getAsString(), f.get("f").getAsString());
			for (var e : f.getAsJsonObject("s").entrySet()) d.s.add(e.getKey(), e.getValue());
			d.pose = f.get("pose").getAsDouble();
			d.part = new ArrayList<>();
			for (JsonElement p : f.getAsJsonArray("part")) {
				JsonArray a = p.getAsJsonArray();
				d.part.add(new Device.Part(a.get(0).getAsInt(), a.get(1).getAsInt(), a.get(2).getAsInt(), Blocks.STONE.defaultBlockState()));
			}
			Pose.Layout l = Pose.layout(d, d.pose);
			String got = toJson(l.blocks()) + toJson(l.rods());
			String want = f.getAsJsonArray("blocks").toString() + f.getAsJsonArray("rods").toString();
			if (!got.equals(want)) helper.fail(d.k + " facing " + d.f + " at " + d.pose + ": Java " + got + " but JavaScript " + want);
			if (Pose.quarterTurns(d, d.pose) != f.get("q").getAsInt()) helper.fail("quarter turns differ for " + d.k + " " + d.f + " " + d.pose);
			n++;
		}
		if (n < 100) helper.fail("Only " + n + " fixtures");
		helper.succeed();
	}

	private static String toJson(List<int[]> list) {
		JsonArray out = new JsonArray();
		for (int[] a : list) {
			JsonArray e = new JsonArray();
			for (int v : a) e.add(v);
			out.add(e);
		}
		return out.toString();
	}

	/** A record survives being saved and read back. */
	@GameTest
	public void recordsRoundTrip(GameTestHelper helper) {
		Device d = new Device("hinge", "east");
		d.pose = 30;
		d.active = true;
		d.box = new int[] {-1, 0, 1, 2, 3, 4};
		d.links.add("minecraft:overworld|1|2|3");
		d.part = new ArrayList<>(List.of(new Device.Part(1, 0, 0, Blocks.OAK_STAIRS.defaultBlockState().setValue(net.minecraft.world.level.block.StairBlock.FACING, Direction.EAST))));
		d.part.add(null);
		Device back = Device.fromJson(d.toJson());
		if (!back.toJson().equals(d.toJson())) helper.fail("Round trip changed the record: " + d.toJson() + " -> " + back.toJson());
		if (!back.part.getFirst().state().equals(d.part.getFirst().state())) helper.fail("Block state not kept");
		helper.succeed();
	}

	/** A hinge swings an arm when powered, and swings it back, exactly as built, when the power goes. */
	@GameTest(structure = S, maxTicks = 200)
	public void hingeSwingsAndComesBack(GameTestHelper helper) {
		BlockPos hinge = put(helper, 10, 8, 10, actuator(ModRegistry.HINGE, Direction.EAST));
		for (int y = 8; y <= 10; y++) put(helper, 11, y, 10, Blocks.STONE);
		put(helper, 11, 10, 10, Blocks.OAK_LOG); // an axis block: it turns with the arm at whole quarter turns
		put(helper, 9, 8, 10, Blocks.REDSTONE_BLOCK);
		Device d = dev(helper, hinge);
		helper.runAfterDelay(60, () -> {
			if (d.pose != 90) helper.fail("Hinge at " + d.pose + " instead of 90");
			if (!is(helper, 11, 8, 11, Blocks.STONE) || !is(helper, 11, 8, 12, Blocks.OAK_LOG)) helper.fail("The arm does not lie along south");
			if (helper.getBlockState(new BlockPos(11, 8, 12)).getValue(net.minecraft.world.level.block.RotatedPillarBlock.AXIS) != Direction.Axis.Z) helper.fail("The log did not turn with the arm");
			if (!is(helper, 11, 9, 10, Blocks.AIR)) helper.fail("The arm left a block behind");
			helper.getLevel().setBlock(helper.absolutePos(new BlockPos(9, 8, 10)), Blocks.AIR.defaultBlockState(), Block.UPDATE_ALL);
		});
		helper.runAfterDelay(130, () -> {
			if (d.pose != 0) helper.fail("Hinge did not swing back (" + d.pose + ")");
			if (!is(helper, 11, 9, 10, Blocks.STONE) || !is(helper, 11, 10, 10, Blocks.OAK_LOG) || !is(helper, 11, 8, 12, Blocks.AIR)) helper.fail("The arm is not back as built");
			if (helper.getBlockState(new BlockPos(11, 10, 10)).getValue(net.minecraft.world.level.block.RotatedPillarBlock.AXIS) != Direction.Axis.Y) helper.fail("The log is not upright again");
			if (d.part != null) helper.fail("Part not forgotten at rest");
			helper.succeed();
		});
	}

	/** A linear actuator pushes a block out on its rod and pulls it back. */
	@GameTest(structure = S, maxTicks = 160)
	public void actuatorPushesOnARod(GameTestHelper helper) {
		BlockPos a = put(helper, 20, 8, 10, actuator(ModRegistry.LINEAR_ACTUATOR, Direction.UP));
		put(helper, 20, 9, 10, Blocks.GOLD_BLOCK);
		Device d = dev(helper, a);
		Devices.setActive(helper.getLevel().getServer(), d, true);
		helper.runAfterDelay(50, () -> {
			if (d.pose != 3) helper.fail("Pushed out " + d.pose + " instead of 3");
			if (!is(helper, 20, 12, 10, Blocks.GOLD_BLOCK)) helper.fail("Block not 3 up");
			if (!is(helper, 20, 10, 10, ModRegistry.ROD)) helper.fail("No rod behind it");
			Devices.setActive(helper.getLevel().getServer(), d, false);
		});
		helper.runAfterDelay(110, () -> {
			if (!is(helper, 20, 9, 10, Blocks.GOLD_BLOCK) || !is(helper, 20, 10, 10, Blocks.AIR)) helper.fail("Not pulled back with the rod");
			helper.succeed();
		});
	}

	/** A part stops at a block that is not its own and stays whole. */
	@GameTest(structure = S, maxTicks = 100)
	public void stopsAtBedrock(GameTestHelper helper) {
		BlockPos h = put(helper, 30, 8, 10, actuator(ModRegistry.HINGE, Direction.EAST));
		put(helper, 31, 8, 10, Blocks.STONE);
		put(helper, 31, 9, 10, Blocks.STONE);
		put(helper, 31, 9, 11, Blocks.BEDROCK);
		Device d = dev(helper, h);
		Devices.setActive(helper.getLevel().getServer(), d, true);
		helper.runAfterDelay(40, () -> {
			if (!d.stuck) helper.fail("Did not stop");
			if (!is(helper, 31, 9, 10, Blocks.STONE) || !is(helper, 31, 9, 11, Blocks.BEDROCK)) helper.fail("Blocks changed");
			if (d.loose) helper.fail("Part still loose (block displays) after stopping");
			helper.succeed();
		});
	}

	/** Chests are never taken along: the chest stays, so the arm is blocked by it. */
	@GameTest(structure = S, maxTicks = 100)
	public void chestsStayPut(GameTestHelper helper) {
		BlockPos h = put(helper, 10, 8, 30, actuator(ModRegistry.TURNTABLE, Direction.UP));
		put(helper, 10, 9, 30, Blocks.STONE);
		put(helper, 11, 9, 30, Blocks.CHEST);
		Device d = dev(helper, h);
		Devices.set(d, "angle", new JsonPrimitive(90));
		Devices.setActive(helper.getLevel().getServer(), d, true);
		helper.runAfterDelay(60, () -> {
			if (!is(helper, 11, 9, 30, Blocks.CHEST)) helper.fail("The chest moved");
			helper.succeed();
		});
	}

	/** With the game rule off nothing moves. */
	@GameTest(structure = S, maxTicks = 100)
	public void gameRuleStopsMoving(GameTestHelper helper) {
		BlockPos h = put(helper, 20, 8, 30, actuator(ModRegistry.HINGE, Direction.EAST));
		put(helper, 21, 8, 30, Blocks.STONE);
		put(helper, 21, 9, 30, Blocks.STONE);
		Device d = dev(helper, h);
		ServerLevel level = helper.getLevel();
		level.getGameRules().set(ModRegistry.MOVING_RULE, false, level.getServer());
		Devices.setActive(level.getServer(), d, true);
		helper.runAfterDelay(10, () -> {
			level.getGameRules().set(ModRegistry.MOVING_RULE, true, level.getServer());
			if (d.pose != 0) helper.fail("Moved although the game rule is off");
			helper.succeed();
		});
	}

	/** A sensor that sees a mob turns on the actuator linked to it (and gives a redstone signal). */
	@GameTest(structure = S, maxTicks = 100)
	public void sensorSeesMob(GameTestHelper helper) {
		BlockPos sensor = put(helper, 30, 1, 30, ModRegistry.SENSOR);
		BlockPos a = put(helper, 34, 8, 30, actuator(ModRegistry.LINEAR_ACTUATOR, Direction.UP));
		Device s = dev(helper, sensor);
		Device d = dev(helper, a);
		Devices.set(s, "target", new JsonPrimitive("mobs"));
		s.links.add(Devices.key(helper.getLevel(), a));
		Mob pig = helper.spawn(EntityTypes.PIG, new BlockPos(31, 1, 31));
		pig.setNoAi(true);
		helper.runAfterDelay(10, () -> {
			if (!s.seen) helper.fail("Sensor did not see the pig");
			if (!d.active) helper.fail("Linked actuator not turned on");
			if (helper.getLevel().getBlockState(sensor).getSignal(helper.getLevel(), sensor, Direction.EAST) == 0) helper.fail("No redstone signal");
			helper.succeed();
		});
	}

	/** The shark kit builds the shark with its mouth open; its controller snaps the jaw shut and opens it again. */
	@GameTest(structure = S, maxTicks = 200)
	public void sharkBites(GameTestHelper helper) {
		ServerLevel level = helper.getLevel();
		var shark = Kit.build(level, "shark", helper.absolutePos(new BlockPos(20, 1, 6)), Direction.SOUTH);
		if (shark == null) {
			helper.fail("No room for the shark");
			return;
		}
		DeviceData data = DeviceData.of(level.getServer());
		Device hinge = data.get(shark.get("jaw"));
		helper.runAfterDelay(30, () -> {
			if (hinge.pose != 45) helper.fail("Jaw not open (" + hinge.pose + ")");
			Devices.trigger(shark.get("controller"), data.get(shark.get("controller")), null);
		});
		helper.runAfterDelay(44, () -> {
			if (hinge.pose != 0) helper.fail("Jaw did not snap shut (" + hinge.pose + ")");
		});
		helper.runAfterDelay(100, () -> {
			if (hinge.pose != 45) helper.fail("Jaw did not open again (" + hinge.pose + ")");
			if (hinge.loose) helper.fail("Jaw still block displays");
			helper.succeed();
		});
	}

	@GameTest(structure = S, maxTicks = 300)
	public void drawbridgeKit(GameTestHelper helper) {
		kitCycles(helper, "drawbridge");
	}

	@GameTest(structure = S, maxTicks = 300)
	public void swingBridgeKit(GameTestHelper helper) {
		kitCycles(helper, "swing_bridge");
	}

	@GameTest(structure = S, maxTicks = 300)
	public void elevatorKit(GameTestHelper helper) {
		kitCycles(helper, "elevator");
	}

	@GameTest(structure = S, maxTicks = 300)
	public void windmillKit(GameTestHelper helper) {
		kitCycles(helper, "windmill");
	}

	@GameTest(structure = S, maxTicks = 300)
	public void carouselKit(GameTestHelper helper) {
		kitCycles(helper, "carousel");
	}

	@GameTest(structure = S, maxTicks = 300)
	public void dragonKit(GameTestHelper helper) {
		kitCycles(helper, "dragon");
	}

	@GameTest(structure = S, maxTicks = 300)
	public void vaultKit(GameTestHelper helper) {
		kitCycles(helper, "vault");
	}

	/**
	 * Builds a kit high up in the test area, starts it (its first controller, or it starts by itself),
	 * checks every actuator gets where it should, starts it again and checks everything is back at rest
	 * exactly as built. The same as the kit part of the Bedrock selftest.
	 */
	private static void kitCycles(GameTestHelper helper, String id) {
		ServerLevel level = helper.getLevel();
		JsonObject kit = Kit.get(id);
		BlockPos base = helper.absolutePos(new BlockPos(20, 6, 6));
		var keys = Kit.build(level, id, base, Direction.SOUTH);
		if (keys == null) {
			helper.fail("No room for the " + id + " kit");
			return;
		}
		DeviceData data = DeviceData.of(level.getServer());
		List<JsonObject> actuators = new ArrayList<>();
		JsonObject controller = null;
		boolean selfStarting = false;
		for (JsonElement e : kit.getAsJsonArray("devices")) {
			JsonObject d = e.getAsJsonObject();
			if (Device.ACTUATORS.contains(d.get("kind").getAsString())) actuators.add(d);
			else if (d.get("kind").getAsString().equals("controller") && controller == null) controller = d;
			if (d.get("active").getAsBoolean()) selfStarting = true;
		}
		java.util.Map<String, List<BlockState>> before = new java.util.HashMap<>();
		for (JsonObject d : actuators) before.put(d.get("name").getAsString(), snapshot(level, base, d));
		java.util.Map<String, Double> most = new java.util.HashMap<>();
		boolean flaps = controller != null && controller.getAsJsonObject("setup").get("program").getAsString().equals("bite3");
		JsonObject ctrl = controller;
		Runnable start = () -> {
			if (ctrl != null) Devices.trigger(keys.get(ctrl.get("name").getAsString()), data.get(keys.get(ctrl.get("name").getAsString())), null);
		};
		for (int t = 1; t < 240; t++) helper.runAfterDelay(t, () -> {
			for (JsonObject d : actuators) most.merge(d.get("name").getAsString(), data.get(keys.get(d.get("name").getAsString())).pose, Math::max);
		});
		if (!selfStarting) helper.runAfterDelay(10, start);
		boolean self = selfStarting;
		helper.runAfterDelay(110, () -> {
			for (JsonObject d : actuators) {
				Device dev = data.get(keys.get(d.get("name").getAsString()));
				if (flaps) continue;
				if (Pose.spin(dev)) {
					if (!dev.active || dev.pose == 0) helper.fail(id + " " + d.get("name").getAsString() + " not turning (" + dev.pose + ")");
				} else {
					int want = d.getAsJsonObject("setup").get(d.get("kind").getAsString().equals("linear_actuator") ? "distance" : "angle").getAsInt();
					if (dev.pose != want) helper.fail(id + " " + d.get("name").getAsString() + " at " + dev.pose + ", not " + want + (dev.stuck ? " (stuck)" : ""));
				}
			}
			if (self) for (JsonObject d : actuators) Devices.setActive(level.getServer(), data.get(keys.get(d.get("name").getAsString())), false);
			else if (!flaps) start.run();
		});
		helper.runAfterDelay(240, () -> {
			for (JsonObject d : actuators) {
				String name = d.get("name").getAsString();
				Device dev = data.get(keys.get(name));
				if (most.getOrDefault(name, 0.0) <= 0) helper.fail(id + " " + name + " never moved");
				if (Pose.spin(dev)) {
					if (dev.active || dev.pose % 90 != 0) helper.fail(id + " " + name + " did not stop on a quarter turn (" + dev.pose + ")");
				} else if (dev.pose != 0) helper.fail(id + " " + name + " not back at rest (" + dev.pose + ")");
				if (dev.loose) helper.fail(id + " " + name + " still block displays");
				if (dev.pose == 0 && !snapshot(level, base, d).equals(before.get(name))) helper.fail(id + " " + name + " not back exactly as built");
			}
			helper.succeed();
		});
	}

	/** The Muncher Helmet eats the block you look at while you sneak, counts it, and levels you up. */
	@GameTest(structure = S, maxTicks = 40)
	public void helmetEats(GameTestHelper helper) {
		var player = helper.makeMockServerPlayerInLevel();
		BlockPos stand = helper.absolutePos(new BlockPos(2, 1, 4));
		player.snapTo(stand.getX() + 0.5, stand.getY(), stand.getZ() + 0.5, 0F, 0F);
		player.lookAt(net.minecraft.commands.arguments.EntityAnchorArgument.Anchor.EYES, net.minecraft.world.phys.Vec3.atCenterOf(helper.absolutePos(new BlockPos(2, 2, 2))));
		player.setItemSlot(net.minecraft.world.entity.EquipmentSlot.HEAD, new net.minecraft.world.item.ItemStack(ModRegistry.MUNCHER_HELMET));
		player.setShiftKeyDown(true);
		var muncher = dk.ulfen.mechatronics.device.MuncherData.of(helper.getLevel().getServer());
		muncher.set(player.getUUID(), 0);
		put(helper, 2, 2, 2, Blocks.STONE);
		dk.ulfen.mechatronics.device.Muncher.tick(player, 2);
		if (!is(helper, 2, 2, 2, Blocks.AIR)) {
			var hit = player.pick(4.5, 1F, false);
			helper.fail("Stone not eaten: wearing=" + dk.ulfen.mechatronics.device.Muncher.wearing(player) + " shift=" + player.isShiftKeyDown() + " mayBuild=" + player.mayBuild()
				+ " spect=" + player.isSpectator() + " hit=" + hit.getType() + " at " + (hit instanceof net.minecraft.world.phys.BlockHitResult b ? b.getBlockPos() : null) + " stone at " + helper.absolutePos(new BlockPos(2, 2, 2))
				+ " eye " + player.getEyePosition() + " rule=" + dk.ulfen.mechatronics.device.Muncher.allowed(helper.getLevel()) + " mayInteract=" + helper.getLevel().mayInteract(player, helper.absolutePos(new BlockPos(2, 2, 2))));
		}
		if (muncher.get(player.getUUID()) != 1) helper.fail("Count " + muncher.get(player.getUUID()) + ", not 1");
		// Bedrock is never eaten.
		put(helper, 2, 2, 2, Blocks.BEDROCK);
		for (int t = 4; t <= 20; t += 2) dk.ulfen.mechatronics.device.Muncher.tick(player, t);
		if (!is(helper, 2, 2, 2, Blocks.BEDROCK)) helper.fail("Bedrock eaten");
		if (muncher.get(player.getUUID()) != 1) helper.fail("Bedrock counted");
		// The 50th block reaches level 1: Haste.
		muncher.set(player.getUUID(), 49);
		put(helper, 2, 2, 2, Blocks.HAY_BLOCK);
		for (int t = 22; t <= 34; t += 2) dk.ulfen.mechatronics.device.Muncher.tick(player, t);
		if (!is(helper, 2, 2, 2, Blocks.AIR)) helper.fail("Hay not eaten");
		if (muncher.get(player.getUUID()) != 50) helper.fail("Count " + muncher.get(player.getUUID()) + ", not 50");
		if (!player.hasEffect(net.minecraft.world.effect.MobEffects.HASTE)) helper.fail("No Haste at level 1");
		// And the helmet grows: it shows the level 1 look.
		int look = player.getItemBySlot(net.minecraft.world.entity.EquipmentSlot.HEAD).getOrDefault(dk.ulfen.mechatronics.ModRegistry.MUNCHER_LOOK, 0);
		if (look != 1) helper.fail("Helmet look " + look + ", not 1");
		// Not sneaking: nothing is eaten.
		player.setShiftKeyDown(false);
		put(helper, 2, 2, 2, Blocks.STONE);
		for (int t = 36; t <= 50; t += 2) dk.ulfen.mechatronics.device.Muncher.tick(player, t);
		if (!is(helper, 2, 2, 2, Blocks.STONE)) helper.fail("Eaten without sneaking");
		helper.succeed();
	}

	private static List<BlockState> snapshot(ServerLevel level, BlockPos base, JsonObject d) {
		JsonArray box = d.getAsJsonArray("box");
		JsonArray lo = box.get(0).getAsJsonArray(), hi = box.get(1).getAsJsonArray();
		List<BlockState> out = new ArrayList<>();
		for (int y = lo.get(1).getAsInt(); y <= hi.get(1).getAsInt(); y++)
			for (int z = lo.get(2).getAsInt(); z <= hi.get(2).getAsInt(); z++)
				for (int x = lo.get(0).getAsInt(); x <= hi.get(0).getAsInt(); x++) {
					BlockState s = level.getBlockState(Kit.at(base, Direction.SOUTH, x, y, z));
					out.add(s.getFluidState().isEmpty() ? s : net.minecraft.world.level.block.Blocks.WATER.defaultBlockState());
				}
		return out;
	}
}
