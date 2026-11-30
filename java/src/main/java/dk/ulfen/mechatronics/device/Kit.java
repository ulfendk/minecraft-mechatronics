package dk.ulfen.mechatronics.device;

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
import net.minecraft.world.level.block.state.BlockState;
import org.jspecify.annotations.Nullable;

/** The Shark Kit (src/kit.mjs, written to mechatronics/kit.json): builds and wires up the shark. */
public final class Kit {
	private Kit() {}

	public record Built(String hinge, String controller, String sensor) {}

	private static JsonObject kit;

	private static JsonObject kit() {
		if (kit == null) kit = Rules.read("/mechatronics/kit.json").getAsJsonObject();
		return kit;
	}

	/** Local (x across, y up, z away from the player) to world, for a shark facing `forward`. */
	private static BlockPos at(BlockPos base, Direction forward, int x, int y, int z) {
		// Keep the local axes right-handed: right = up x forward.
		Direction right = Direction.getApproximateNearest(forward.getStepZ(), 0, -forward.getStepX());
		return base.offset(right.getStepX() * x + forward.getStepX() * z, y, right.getStepZ() * x + forward.getStepZ() * z);
	}

	private static Direction dir(Direction forward, String local) {
		Direction right = Direction.getApproximateNearest(forward.getStepZ(), 0, -forward.getStepX());
		return switch (local) {
			case "east" -> right;
			case "west" -> right.getOpposite();
			case "south" -> forward;
			case "north" -> forward.getOpposite();
			default -> Direction.byName(local);
		};
	}

	private static BlockPos at(BlockPos base, Direction forward, JsonArray p) {
		return at(base, forward, p.get(0).getAsInt(), p.get(1).getAsInt(), p.get(2).getAsInt());
	}

	public static @Nullable Built build(ServerLevel level, BlockPos base, Direction forward) {
		JsonObject k = kit();
		for (JsonElement e : k.getAsJsonArray("blocks")) {
			if (!Motion.replaceable(level, at(base, forward, e.getAsJsonArray()))) return null;
		}
		for (JsonElement e : k.getAsJsonArray("blocks")) {
			JsonArray a = e.getAsJsonArray();
			String id = a.get(3).getAsString();
			Block block = BuiltInRegistries.BLOCK.getValue(Identifier.parse(id.contains(":") ? id : "minecraft:" + id));
			BlockState state = block.defaultBlockState();
			if (block instanceof ToothBlock) state = state.setValue(ToothBlock.FACING, Direction.byName(a.get(4).getAsString()));
			else if (block instanceof ActuatorBlock) state = state.setValue(ActuatorBlock.FACING, dir(forward, a.get(4).getAsString()));
			level.setBlock(at(base, forward, a), state, Block.UPDATE_ALL);
		}
		DeviceData data = DeviceData.of(level.getServer());
		JsonObject setup = k.getAsJsonObject("setup");
		JsonObject h = k.getAsJsonObject("hinge");
		BlockPos hingePos = at(base, forward, h.getAsJsonArray("at"));
		String hingeKey = Devices.key(level, hingePos);
		Device hinge = new Device("hinge", dir(forward, h.get("facing").getAsString()).getName());
		for (var e : setup.getAsJsonObject("hinge").entrySet()) hinge.s.add(e.getKey(), e.getValue());
		JsonArray box = k.getAsJsonArray("jawBox");
		BlockPos c0 = at(base, forward, box.get(0).getAsJsonArray()), c1 = at(base, forward, box.get(1).getAsJsonArray());
		hinge.box = new int[] {
			Math.min(c0.getX(), c1.getX()) - hingePos.getX(), Math.min(c0.getY(), c1.getY()) - hingePos.getY(), Math.min(c0.getZ(), c1.getZ()) - hingePos.getZ(),
			Math.max(c0.getX(), c1.getX()) - hingePos.getX(), Math.max(c0.getY(), c1.getY()) - hingePos.getY(), Math.max(c0.getZ(), c1.getZ()) - hingePos.getZ(),
		};
		hinge.active = true; // the mouth opens as soon as it is built
		data.put(hingeKey, hinge);
		BlockPos ctrlPos = at(base, forward, k.getAsJsonArray("controller"));
		String ctrlKey = Devices.key(level, ctrlPos);
		Device ctrl = new Device("controller", "up");
		for (var e : setup.getAsJsonObject("controller").entrySet()) ctrl.s.add(e.getKey(), e.getValue());
		ctrl.links.add(hingeKey);
		data.put(ctrlKey, ctrl);
		BlockPos sensorPos = at(base, forward, k.getAsJsonArray("sensor"));
		String sensorKey = Devices.key(level, sensorPos);
		Device sensor = new Device("sensor", "up");
		for (var e : setup.getAsJsonObject("sensor").entrySet()) sensor.s.add(e.getKey(), e.getValue());
		sensor.links.add(ctrlKey);
		data.put(sensorKey, sensor);
		level.playSound(null, hingePos, SoundEvents.ANVIL_USE, SoundSource.BLOCKS, 0.8F, 0.7F);
		return new Built(hingeKey, ctrlKey, sensorKey);
	}
}
