package dk.ulfen.mechatronics.device;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import dk.ulfen.mechatronics.ModRegistry;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.Identifier;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.block.LiquidBlock;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.Property;
import org.jspecify.annotations.Nullable;

/** Which blocks a part takes along and where it may go (src/movable.mjs), and turning block states. */
public final class Motion {
	private Motion() {}

	/** May this block be part of a moving part? */
	public static boolean movable(BlockState state) {
		if (state.isAir() || state.getBlock() instanceof LiquidBlock || state.hasBlockEntity()) return false;
		if (state.getBlock().defaultDestroyTime() < 0) return false;
		Identifier id = BuiltInRegistries.BLOCK.getKey(state.getBlock());
		if (id.getNamespace().equals(ModRegistry.MOD_ID)) return ModRegistry.DECOR.contains(state.getBlock());
		return !Rules.NEVER.matcher(id.getPath()).matches();
	}

	/** May a part move into this cell? */
	public static boolean replaceable(ServerLevel level, BlockPos pos) {
		if (!level.isInWorldBounds(pos)) return false;
		BlockState state = level.getBlockState(pos);
		if (state.isAir() || state.getBlock() instanceof LiquidBlock || state.canBeReplaced()) return true;
		return Rules.REPLACEABLE.matcher(BuiltInRegistries.BLOCK.getKey(state.getBlock()).getPath()).matches();
	}

	/** The moving part of an actuator at rest: the blocks in its box, or those attached to its front. Null when too big. */
	public static @Nullable List<Device.Part> assemble(ServerLevel level, BlockPos pos, Device d) {
		List<Device.Part> part = new ArrayList<>();
		if (d.box != null) {
			int[] b = d.box;
			if ((long) (b[3] - b[0] + 1) * (b[4] - b[1] + 1) * (b[5] - b[2] + 1) > Rules.MAX_BOX) return null;
			for (int y = b[1]; y <= b[4]; y++)
				for (int z = b[2]; z <= b[5]; z++)
					for (int x = b[0]; x <= b[3]; x++) {
						if (x == 0 && y == 0 && z == 0) continue;
						BlockState s = level.getBlockState(pos.offset(x, y, z));
						if (!movable(s)) continue;
						part.add(new Device.Part(x, y, z, s));
						if (part.size() > Rules.MAX_PART) return null;
					}
		} else {
			int[] f = Pose.dir(d.f);
			Set<BlockPos> seen = new HashSet<>();
			seen.add(BlockPos.ZERO);
			ArrayDeque<BlockPos> queue = new ArrayDeque<>();
			BlockPos first = new BlockPos(f[0], f[1], f[2]);
			seen.add(first);
			queue.add(first);
			while (!queue.isEmpty()) {
				BlockPos o = queue.poll();
				BlockState s = level.getBlockState(pos.offset(o));
				if (!movable(s)) continue;
				part.add(new Device.Part(o.getX(), o.getY(), o.getZ(), s));
				if (part.size() > Rules.MAX_PART) return null;
				for (Direction dir : Direction.values()) {
					BlockPos n = o.relative(dir);
					if (seen.add(n)) queue.add(n);
				}
			}
		}
		Pose.sort(part);
		return part;
	}

	/** A block state turned q quarter turns about an axis (blocks that face a way turn with the part). */
	public static BlockState turn(BlockState state, String axis, int q) {
		if (q <= 0) return state;
		if (axis.equals("up") || axis.equals("down")) {
			// Right-handed about up is anticlockwise seen from above.
			Rotation r = switch (axis.equals("up") ? q : (4 - q) % 4) {
				case 1 -> Rotation.COUNTERCLOCKWISE_90;
				case 2 -> Rotation.CLOCKWISE_180;
				case 3 -> Rotation.CLOCKWISE_90;
				default -> Rotation.NONE;
			};
			return state.rotate(r);
		}
		BlockState out = state;
		for (Property<?> p : state.getProperties()) out = turnProperty(out, p, axis, q);
		return out;
	}

	@SuppressWarnings({"unchecked", "rawtypes"})
	private static BlockState turnProperty(BlockState state, Property p, String axis, int q) {
		Object v = state.getValue(p);
		Object to = null;
		if (v instanceof Direction d) to = Pose.rotateDir(d, axis, q);
		else if (v instanceof Direction.Axis a) to = Pose.rotateDir(Direction.fromAxisAndDirection(a, Direction.AxisDirection.POSITIVE), axis, q).getAxis();
		if (to == null || !p.getPossibleValues().contains(to)) return state;
		return state.setValue(p, (Comparable) to);
	}
}
