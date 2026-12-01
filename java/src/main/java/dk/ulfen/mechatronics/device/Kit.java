package dk.ulfen.mechatronics.device;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import dk.ulfen.mechatronics.block.ActuatorBlock;
import dk.ulfen.mechatronics.block.ToothBlock;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.Identifier;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.ButtonBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.AttachFace;
import org.jspecify.annotations.Nullable;

/** The kits (src/kits/, written to mechatronics/kits.json): builds one and wires it up. */
public final class Kit {
	private Kit() {}

	private static @Nullable Map<String, JsonObject> kits;

	public static Map<String, JsonObject> all() {
		if (kits == null) {
			Map<String, JsonObject> m = new LinkedHashMap<>();
			for (JsonElement e : Rules.read("/mechatronics/kits.json").getAsJsonArray()) m.put(e.getAsJsonObject().get("id").getAsString(), e.getAsJsonObject());
			kits = m;
		}
		return kits;
	}

	public static JsonObject get(String id) {
		JsonObject k = all().get(id);
		if (k == null) throw new IllegalArgumentException("No kit " + id);
		return k;
	}

	/** How much room a kit needs, as "W x H x D". */
	public static String size(String id) {
		return get(id).get("size").getAsString();
	}

	private static Direction right(Direction forward) {
		// Keep the local axes right-handed: right = up x forward.
		return Direction.getApproximateNearest(forward.getStepZ(), 0, -forward.getStepX());
	}

	/** Local (x across, y up, z away from the player) to world, for a kit facing `forward`. */
	public static BlockPos at(BlockPos base, Direction forward, int x, int y, int z) {
		Direction right = right(forward);
		return base.offset(right.getStepX() * x + forward.getStepX() * z, y, right.getStepZ() * x + forward.getStepZ() * z);
	}

	public static BlockPos at(BlockPos base, Direction forward, JsonArray p) {
		return at(base, forward, p.get(0).getAsInt(), p.get(1).getAsInt(), p.get(2).getAsInt());
	}

	public static Direction dir(Direction forward, String local) {
		return switch (local) {
			case "east" -> right(forward);
			case "west" -> right(forward).getOpposite();
			case "south" -> forward;
			case "north" -> forward.getOpposite();
			default -> Direction.byName(local);
		};
	}

	/** Above ground the kit's whole box must be free; below, its own cells must be diggable. */
	public static boolean hasRoom(ServerLevel level, JsonObject k, BlockPos base, Direction forward) {
		JsonArray clear = k.getAsJsonArray("clear");
		JsonArray lo = clear.get(0).getAsJsonArray(), hi = clear.get(1).getAsJsonArray();
		for (int y = lo.get(1).getAsInt(); y <= hi.get(1).getAsInt(); y++)
			for (int z = lo.get(2).getAsInt(); z <= hi.get(2).getAsInt(); z++)
				for (int x = lo.get(0).getAsInt(); x <= hi.get(0).getAsInt(); x++)
					if (!Motion.replaceable(level, at(base, forward, x, y, z))) return false;
		for (JsonElement e : k.getAsJsonArray("blocks")) {
			JsonArray a = e.getAsJsonArray();
			if (a.get(1).getAsInt() >= 0) continue;
			BlockPos p = at(base, forward, a);
			if (!level.isInWorldBounds(p)) return false;
			if (!Motion.replaceable(level, p) && !Motion.movable(level.getBlockState(p))) return false;
		}
		return true;
	}

	private static BlockState state(JsonArray a, Direction forward) {
		String id = a.get(3).getAsString();
		Block block = BuiltInRegistries.BLOCK.getValue(Identifier.parse(id.contains(":") ? id : "minecraft:" + id));
		BlockState state = block.defaultBlockState();
		if (a.size() < 5) return state;
		String face = a.get(4).getAsString();
		if (block instanceof ToothBlock) return state.setValue(ToothBlock.FACING, Direction.byName(face));
		if (block instanceof ActuatorBlock) return state.setValue(ActuatorBlock.FACING, dir(forward, face));
		if (block instanceof ButtonBlock) {
			Direction d = dir(forward, face);
			if (d == Direction.UP) return state.setValue(ButtonBlock.FACE, AttachFace.FLOOR).setValue(ButtonBlock.FACING, forward);
			if (d == Direction.DOWN) return state.setValue(ButtonBlock.FACE, AttachFace.CEILING).setValue(ButtonBlock.FACING, forward);
			return state.setValue(ButtonBlock.FACE, AttachFace.WALL).setValue(ButtonBlock.FACING, d);
		}
		return state;
	}

	private static boolean late(String id) {
		return id.endsWith("_button") || id.equals("lantern");
	}

	/** Builds kit `id`; returns its devices' keys by name, or null (building nothing) when there is no room. */
	public static @Nullable Map<String, String> build(ServerLevel level, String id, BlockPos base, Direction forward) {
		JsonObject k = get(id);
		if (!hasRoom(level, k, base, forward)) return null;
		List<JsonArray> blocks = new ArrayList<>(), later = new ArrayList<>();
		for (JsonElement e : k.getAsJsonArray("blocks")) {
			JsonArray a = e.getAsJsonArray();
			(late(a.get(3).getAsString()) ? later : blocks).add(a);
		}
		blocks.addAll(later);
		List<BlockPos> placed = new ArrayList<>();
		for (JsonArray a : blocks) {
			BlockPos p = at(base, forward, a);
			level.setBlock(p, state(a, forward), Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE);
			placed.add(p);
		}
		// Now that everything is there: fences, bars and the like join up with their neighbours.
		for (BlockPos p : placed) {
			BlockState s = level.getBlockState(p);
			BlockState joined = Block.updateFromNeighbourShapes(s, level, p);
			if (joined != s) level.setBlock(p, joined, Block.UPDATE_CLIENTS | Block.UPDATE_KNOWN_SHAPE);
		}
		for (BlockPos p : placed) level.updateNeighborsAt(p, level.getBlockState(p).getBlock());

		DeviceData data = DeviceData.of(level.getServer());
		Map<String, String> keys = new LinkedHashMap<>();
		for (JsonElement e : k.getAsJsonArray("devices")) {
			JsonObject d = e.getAsJsonObject();
			keys.put(d.get("name").getAsString(), Devices.key(level, at(base, forward, d.getAsJsonArray("at"))));
		}
		BlockPos first = null;
		for (JsonElement e : k.getAsJsonArray("devices")) {
			JsonObject d = e.getAsJsonObject();
			BlockPos pos = at(base, forward, d.getAsJsonArray("at"));
			if (first == null) first = pos;
			String facing = d.get("facing").isJsonNull() ? "up" : dir(forward, d.get("facing").getAsString()).getName();
			Device dev = new Device(d.get("kind").getAsString(), facing);
			for (var s : d.getAsJsonObject("setup").entrySet()) dev.s.add(s.getKey(), s.getValue());
			if (!d.get("box").isJsonNull()) {
				JsonArray box = d.getAsJsonArray("box");
				BlockPos c0 = at(base, forward, box.get(0).getAsJsonArray()), c1 = at(base, forward, box.get(1).getAsJsonArray());
				dev.box = new int[] {
					Math.min(c0.getX(), c1.getX()) - pos.getX(), Math.min(c0.getY(), c1.getY()) - pos.getY(), Math.min(c0.getZ(), c1.getZ()) - pos.getZ(),
					Math.max(c0.getX(), c1.getX()) - pos.getX(), Math.max(c0.getY(), c1.getY()) - pos.getY(), Math.max(c0.getZ(), c1.getZ()) - pos.getZ(),
				};
			}
			dev.active = d.get("active").getAsBoolean();
			for (JsonElement l : d.getAsJsonArray("links")) dev.links.add(keys.get(l.getAsString()));
			data.put(keys.get(d.get("name").getAsString()), dev);
		}
		if (first != null) level.playSound(null, first, SoundEvents.ANVIL_USE, SoundSource.BLOCKS, 0.8F, 0.7F);
		return keys;
	}
}
