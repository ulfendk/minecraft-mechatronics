package dk.ulfen.mechatronics.device;

import java.util.ArrayList;
import java.util.List;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonNull;
import com.google.gson.JsonObject;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import net.minecraft.commands.arguments.blocks.BlockStateParser;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import org.jspecify.annotations.Nullable;

/** A device's record: the same fields as on Bedrock (see newDevice in src/lib/pose.mjs). */
public final class Device {
	public static final List<String> ACTUATORS = List.of("hinge", "turntable", "linear_actuator");

	/** One block of a moving part, as an offset from the device at rest. */
	public record Part(int x, int y, int z, BlockState state) {}

	public String k;
	public String f;
	public JsonObject s;
	public double pose;
	public boolean active, stuck, powered, seen;
	/** True while the part is shown as block displays instead of blocks (Java only). */
	public boolean loose;
	/** The moving part while it is away from rest (entries become null when broken); null at rest. */
	public @Nullable List<@Nullable Part> part;
	public int @Nullable [] box;
	public List<String> links = new ArrayList<>();

	public Device(String kind, String front) {
		k = kind;
		f = front;
		s = Rules.defaults(kind);
	}

	public boolean actuator() {
		return ACTUATORS.contains(k);
	}

	public boolean rotary() {
		return k.equals("hinge") || k.equals("turntable");
	}

	public int i(String id) {
		return s.get(id).getAsInt();
	}

	public String str(String id) {
		return s.get(id).getAsString();
	}

	public JsonObject toJson() {
		JsonObject o = new JsonObject();
		o.addProperty("k", k);
		o.addProperty("f", f);
		o.add("s", s.deepCopy());
		o.addProperty("pose", pose);
		o.addProperty("active", active);
		o.addProperty("stuck", stuck);
		o.addProperty("powered", powered);
		o.addProperty("seen", seen);
		o.addProperty("loose", loose);
		if (part != null) {
			JsonArray a = new JsonArray();
			for (Part p : part) {
				if (p == null) {
					a.add(JsonNull.INSTANCE);
					continue;
				}
				JsonArray e = new JsonArray();
				e.add(p.x());
				e.add(p.y());
				e.add(p.z());
				e.add(BlockStateParser.serialize(p.state()));
				a.add(e);
			}
			o.add("part", a);
		}
		if (box != null) {
			JsonArray a = new JsonArray();
			for (int v : box) a.add(v);
			o.add("box", a);
		}
		JsonArray l = new JsonArray();
		links.forEach(l::add);
		o.add("links", l);
		return o;
	}

	public static Device fromJson(JsonObject o) {
		Device d = new Device(o.get("k").getAsString(), o.get("f").getAsString());
		JsonObject s = o.getAsJsonObject("s");
		for (var e : s.entrySet()) d.s.add(e.getKey(), e.getValue());
		d.pose = o.get("pose").getAsDouble();
		d.active = o.get("active").getAsBoolean();
		d.stuck = bool(o, "stuck");
		d.powered = bool(o, "powered");
		d.seen = bool(o, "seen");
		d.loose = bool(o, "loose");
		if (o.has("part") && o.get("part").isJsonArray()) {
			d.part = new ArrayList<>();
			for (JsonElement e : o.getAsJsonArray("part")) {
				if (e.isJsonNull()) {
					d.part.add(null);
					continue;
				}
				JsonArray a = e.getAsJsonArray();
				d.part.add(new Part(a.get(0).getAsInt(), a.get(1).getAsInt(), a.get(2).getAsInt(), parseState(a.get(3).getAsString())));
			}
		}
		if (o.has("box") && o.get("box").isJsonArray()) {
			JsonArray a = o.getAsJsonArray("box");
			d.box = new int[6];
			for (int i = 0; i < 6; i++) d.box[i] = a.get(i).getAsInt();
		}
		if (o.has("links")) o.getAsJsonArray("links").forEach(e -> d.links.add(e.getAsString()));
		return d;
	}

	private static boolean bool(JsonObject o, String key) {
		return o.has(key) && o.get(key).getAsBoolean();
	}

	public static BlockState parseState(String s) {
		try {
			return BlockStateParser.parseForBlock(BuiltInRegistries.BLOCK, s, false).blockState();
		} catch (CommandSyntaxException e) {
			return Blocks.AIR.defaultBlockState();
		}
	}
}
