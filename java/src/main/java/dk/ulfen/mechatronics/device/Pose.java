package dk.ulfen.mechatronics.device;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import net.minecraft.core.Direction;

/**
 * Where a moving part's blocks are at a pose. The same maths as src/lib/pose.mjs (the Bedrock
 * scripts use that file); MechatronicsGameTests.poseMatchesJavaScript checks they agree.
 */
public final class Pose {
	private Pose() {}

	/** Blocks as {index, x, y, z} and rods as {x, y, z}, offsets from the device. */
	public record Layout(List<int[]> blocks, List<int[]> rods) {}

	public static int[] dir(String name) {
		Direction d = Direction.byName(name);
		return new int[] {d.getStepX(), d.getStepY(), d.getStepZ()};
	}

	public static int cell(double v) {
		return (int) Math.floor(v + 0.5 + 1e-7);
	}

	private static double[] sincos(double deg) {
		double d = ((deg % 360) + 360) % 360;
		if (d == 0) return new double[] {0, 1};
		if (d == 90) return new double[] {1, 0};
		if (d == 180) return new double[] {0, -1};
		if (d == 270) return new double[] {-1, 0};
		double r = d * Math.PI / 180;
		return new double[] {Math.sin(r), Math.cos(r)};
	}

	/** Rotates v about the axis along `axis` through the origin, right-handed, by deg. */
	public static double[] rotate(double[] v, String axis, double deg) {
		int[] a = dir(axis);
		double[] sc = sincos(deg);
		double s = sc[0], c = sc[1];
		double x = v[0], y = v[1], z = v[2];
		double dot = a[0] * x + a[1] * y + a[2] * z;
		double cx = a[1] * z - a[2] * y, cy = a[2] * x - a[0] * z, cz = a[0] * y - a[1] * x;
		return new double[] {
			x * c + cx * s + a[0] * dot * (1 - c),
			y * c + cy * s + a[1] * dot * (1 - c),
			z * c + cz * s + a[2] * dot * (1 - c),
		};
	}

	public static double signedAngle(Device d, double pose) {
		return d.i("direction") != 0 ? -pose : pose;
	}

	/** Whole quarter turns at this pose (0-3), or -1 between them. */
	public static int quarterTurns(Device d, double pose) {
		if (!d.rotary()) return 0;
		double a = signedAngle(d, pose);
		long q = Math.round(a / 90);
		if (Math.abs(a - q * 90) > 1e-6) return -1;
		return (int) (((q % 4) + 4) % 4);
	}

	/** A direction turned q quarter turns about an axis. */
	public static Direction rotateDir(Direction d, String axis, int q) {
		double[] v = {d.getStepX(), d.getStepY(), d.getStepZ()};
		for (int i = 0; i < q; i++) v = rotate(v, axis, 90);
		return Direction.getApproximateNearest(v[0], v[1], v[2]);
	}

	/** A point (relative to the device's centre) moved to a pose. */
	public static double[] movePoint(Device d, double[] p, double pose) {
		if (d.rotary()) return rotate(p, d.f, signedAngle(d, pose));
		int[] f = dir(d.f);
		return new double[] {p[0] + f[0] * pose, p[1] + f[1] * pose, p[2] + f[2] * pose};
	}

	private static long key(int x, int y, int z) {
		return ((long) (x + 4096) << 26) | ((long) (y + 4096) << 13) | (z + 4096);
	}

	public static Layout layout(Device d, double pose) {
		Set<Long> taken = new HashSet<>();
		taken.add(key(0, 0, 0));
		List<int[]> blocks = new ArrayList<>();
		List<int[]> rods = new ArrayList<>();
		var part = d.part;
		if (part == null) return new Layout(blocks, rods);
		if (d.rotary()) {
			// Each cell takes the block that turns onto it (sampling backwards): no holes at an angle.
			double a = signedAngle(d, pose);
			java.util.Map<Long, Integer> index = new java.util.HashMap<>();
			int[] lo = {Integer.MAX_VALUE, Integer.MAX_VALUE, Integer.MAX_VALUE}, hi = {Integer.MIN_VALUE, Integer.MIN_VALUE, Integer.MIN_VALUE};
			for (int i = 0; i < part.size(); i++) {
				Device.Part p = part.get(i);
				if (p == null) continue;
				index.putIfAbsent(key(p.x(), p.y(), p.z()), i);
				double[] r = rotate(new double[] {p.x(), p.y(), p.z()}, d.f, a);
				for (int c = 0; c < 3; c++) {
					lo[c] = Math.min(lo[c], cell(r[c]) - 1);
					hi[c] = Math.max(hi[c], cell(r[c]) + 1);
				}
			}
			for (int y = lo[1]; y <= hi[1]; y++)
				for (int z = lo[2]; z <= hi[2]; z++)
					for (int x = lo[0]; x <= hi[0]; x++) {
						if (x == 0 && y == 0 && z == 0) continue;
						double[] src = rotate(new double[] {x, y, z}, d.f, -a);
						Integer i = index.get(key(cell(src[0]), cell(src[1]), cell(src[2])));
						if (i != null) blocks.add(new int[] {i, x, y, z});
					}
			return new Layout(blocks, rods);
		}
		int[] f = dir(d.f);
		int n = cell(pose);
		for (int i = 0; i < part.size(); i++) {
			Device.Part p = part.get(i);
			if (p == null) continue;
			int x = p.x() + f[0] * n, y = p.y() + f[1] * n, z = p.z() + f[2] * n;
			if (!taken.add(key(x, y, z))) continue;
			blocks.add(new int[] {i, x, y, z});
		}
		for (int j = 1; j <= n; j++) {
			if (!taken.contains(key(f[0] * j, f[1] * j, f[2] * j))) rods.add(new int[] {f[0] * j, f[1] * j, f[2] * j});
		}
		return new Layout(blocks, rods);
	}

	public static boolean spin(Device d) {
		return d.k.equals("turntable") && d.i("angle") == 360;
	}

	public static double target(Device d) {
		if (d.k.equals("linear_actuator")) return d.active ? d.i("distance") : 0;
		if (spin(d)) return d.active ? Double.POSITIVE_INFINITY : Math.ceil(d.pose / 90 - 1e-6) * 90;
		return d.active ? d.i("angle") : 0;
	}

	public static double next(Device d) {
		double speed = (d.rotary() ? Rules.ROTATE_SPEEDS : Rules.SLIDE_SPEEDS)[d.i("speed") - 1];
		double target = target(d);
		double p = d.pose, n;
		if (target == Double.POSITIVE_INFINITY) n = p + speed;
		else if (Math.abs(target - p) <= speed + 1e-9) n = target;
		else n = p + Math.signum(target - p) * speed;
		if (spin(d) && n >= 360 - 1e-9) n -= 360;
		return Math.round(n * 1e6) / 1e6;
	}

	/** Sorted like sortPart in pose.mjs: bottom up, then north to south, then west to east. */
	public static void sort(List<Device.Part> part) {
		part.sort((a, b) -> a.y() != b.y() ? a.y() - b.y() : a.z() != b.z() ? a.z() - b.z() : a.x() - b.x());
	}
}
