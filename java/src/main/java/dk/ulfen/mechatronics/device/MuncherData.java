package dk.ulfen.mechatronics.device;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import com.mojang.serialization.Codec;
import dk.ulfen.mechatronics.ModRegistry;
import net.minecraft.server.MinecraftServer;
import net.minecraft.world.level.saveddata.SavedData;
import net.minecraft.world.level.saveddata.SavedDataType;

/** How many blocks each player has eaten with the Muncher Helmet, saved with the world. */
public final class MuncherData extends SavedData {
	public static final Codec<MuncherData> CODEC = Codec.unboundedMap(Codec.STRING, Codec.INT).xmap(MuncherData::new, d -> d.eaten);
	public static final SavedDataType<MuncherData> TYPE = new SavedDataType<>(ModRegistry.id("muncher"), MuncherData::new, CODEC, null);

	private final Map<String, Integer> eaten = new HashMap<>();

	public MuncherData() {}

	private MuncherData(Map<String, Integer> raw) {
		eaten.putAll(raw);
	}

	public static MuncherData of(MinecraftServer server) {
		return server.overworld().getDataStorage().computeIfAbsent(TYPE);
	}

	public int get(UUID player) {
		return eaten.getOrDefault(player.toString(), 0);
	}

	public void set(UUID player, int count) {
		eaten.put(player.toString(), count);
		setDirty();
	}
}
