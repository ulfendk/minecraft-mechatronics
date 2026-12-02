package dk.ulfen.mechatronics.device;

import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;

/**
 * The rules shared with the Bedrock add-on (src/lib/pose.mjs, src/movable.mjs), read from the
 * generated mechatronics/rules.json so both editions always agree.
 */
public final class Rules {
	public record Setting(String id, List<JsonElement> values, JsonElement def) {}

	public static final Map<String, List<Setting>> SETTINGS = new LinkedHashMap<>();
	public static final Map<String, List<String>> PROGRAMS = new LinkedHashMap<>();
	public static final Map<String, Integer> PAGES = new LinkedHashMap<>();
	public static double[] ROTATE_SPEEDS, SLIDE_SPEEDS;
	public static int STEP_TICKS, MAX_PART, MAX_BOX, LINK_RANGE;
	public static float BITE_DAMAGE;
	public static Pattern NEVER, REPLACEABLE, KEEP;

	private Rules() {}

	public static JsonElement read(String path) {
		try (var in = Rules.class.getResourceAsStream(path)) {
			if (in == null) throw new IllegalStateException(path + " is missing: run `npm run build` first");
			return JsonParser.parseReader(new InputStreamReader(in, StandardCharsets.UTF_8));
		} catch (java.io.IOException e) {
			throw new IllegalStateException(e);
		}
	}

	public static void load() {
		JsonObject r = read("/mechatronics/rules.json").getAsJsonObject();
		for (var e : r.getAsJsonObject("settings").entrySet()) {
			List<Setting> list = new ArrayList<>();
			for (JsonElement s : e.getValue().getAsJsonArray()) {
				JsonObject o = s.getAsJsonObject();
				List<JsonElement> values = new ArrayList<>();
				o.getAsJsonArray("values").forEach(values::add);
				list.add(new Setting(o.get("id").getAsString(), values, o.has("def") ? o.get("def") : values.getFirst()));
			}
			SETTINGS.put(e.getKey(), list);
		}
		for (var e : r.getAsJsonObject("programs").entrySet()) {
			List<String> steps = new ArrayList<>();
			e.getValue().getAsJsonArray().forEach(s -> steps.add(s.getAsString()));
			PROGRAMS.put(e.getKey(), steps);
		}
		for (var e : r.getAsJsonObject("pages").entrySet()) PAGES.put(e.getKey(), e.getValue().getAsInt());
		ROTATE_SPEEDS = doubles(r.getAsJsonObject("speeds").getAsJsonArray("rotate"));
		SLIDE_SPEEDS = doubles(r.getAsJsonObject("speeds").getAsJsonArray("slide"));
		STEP_TICKS = r.get("stepTicks").getAsInt();
		MAX_PART = r.get("maxPart").getAsInt();
		MAX_BOX = r.get("maxBox").getAsInt();
		LINK_RANGE = r.get("linkRange").getAsInt();
		BITE_DAMAGE = r.get("biteDamage").getAsFloat();
		NEVER = Pattern.compile(r.get("never").getAsString());
		REPLACEABLE = Pattern.compile(r.get("replaceable").getAsString());
		KEEP = Pattern.compile(r.get("keep").getAsString());
		Muncher.load(r.getAsJsonObject("muncher"));
	}

	private static double[] doubles(com.google.gson.JsonArray a) {
		double[] out = new double[a.size()];
		for (int i = 0; i < out.length; i++) out[i] = a.get(i).getAsDouble();
		return out;
	}

	public static JsonObject defaults(String kind) {
		JsonObject s = new JsonObject();
		for (Setting setting : SETTINGS.get(kind)) s.add(setting.id(), setting.def());
		return s;
	}

	/** The next value of a setting (wraps). */
	public static JsonElement cycle(String kind, JsonObject s, String id) {
		for (Setting setting : SETTINGS.get(kind)) {
			if (!setting.id().equals(id)) continue;
			int i = setting.values().indexOf(s.get(id));
			return setting.values().get((i + 1) % setting.values().size());
		}
		throw new IllegalArgumentException(id);
	}
}
