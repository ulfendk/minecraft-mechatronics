package dk.ulfen.mechatronics.device;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;

import com.google.gson.JsonParser;
import com.mojang.serialization.Codec;
import dk.ulfen.mechatronics.ModRegistry;
import net.minecraft.server.MinecraftServer;
import net.minecraft.world.level.saveddata.SavedData;
import net.minecraft.world.level.saveddata.SavedDataType;

/** Every device's record, saved with the world (one store for all dimensions, keyed like on Bedrock). */
public final class DeviceData extends SavedData {
	public static final Codec<DeviceData> CODEC = Codec.unboundedMap(Codec.STRING, Codec.STRING).xmap(DeviceData::new, DeviceData::save);
	public static final SavedDataType<DeviceData> TYPE = new SavedDataType<>(ModRegistry.id("devices"), DeviceData::new, CODEC, null);

	private final Map<String, Device> devices = new LinkedHashMap<>();

	public DeviceData() {}

	private DeviceData(Map<String, String> raw) {
		for (var e : raw.entrySet()) {
			try {
				devices.put(e.getKey(), Device.fromJson(JsonParser.parseString(e.getValue()).getAsJsonObject()));
			} catch (RuntimeException ignored) {
				// A record we cannot read is dropped (the blocks stay where they are).
			}
		}
	}

	private Map<String, String> save() {
		Map<String, String> out = new HashMap<>();
		for (var e : devices.entrySet()) out.put(e.getKey(), e.getValue().toJson().toString());
		return out;
	}

	public static DeviceData of(MinecraftServer server) {
		return server.overworld().getDataStorage().computeIfAbsent(TYPE);
	}

	public Map<String, Device> all() {
		return devices;
	}

	public Device get(String key) {
		return devices.get(key);
	}

	public void put(String key, Device d) {
		devices.put(key, d);
		setDirty();
	}

	public void remove(String key) {
		devices.remove(key);
		setDirty();
	}
}
