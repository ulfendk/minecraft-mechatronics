package dk.ulfen.mechatronics.item;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.google.gson.JsonElement;
import dk.ulfen.mechatronics.device.Device;
import dk.ulfen.mechatronics.device.DeviceData;
import dk.ulfen.mechatronics.device.Devices;
import dk.ulfen.mechatronics.device.Rules;
import net.minecraft.core.BlockPos;
import net.minecraft.core.component.DataComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.component.CustomData;

/** What the wrench, linker and remote do, and right-clicking a device by hand (same as scripts/tools.js). */
public final class Tools {
	private Tools() {}

	private static final class Selection {
		final Map<String, Integer> setting = new HashMap<>();
		String source;
		String cornerDim;
		BlockPos corner;
		BlockPos[] box;
	}

	private static final Map<UUID, Selection> PLAYERS = new HashMap<>();

	private static Selection of(Player p) {
		return PLAYERS.computeIfAbsent(p.getUUID(), u -> new Selection());
	}

	private static void say(Player p, String key, Object... args) {
		p.sendOverlayMessage(Component.translatable(key, args));
	}

	private static Component value(String id, JsonElement v) {
		return Component.translatable("mechatronics.value." + id + "." + v.getAsString());
	}

	private static Component setting(String id) {
		return Component.translatable("mechatronics.setting." + id);
	}

	private static Component name(String kind) {
		return Component.translatable("block.mechatronics." + kind);
	}

	public static void wrench(ServerLevel level, BlockPos pos, Player player) {
		Device d = Devices.at(level, pos);
		if (d == null) return;
		Selection s = of(player);
		List<Rules.Setting> list = Rules.SETTINGS.get(d.k);
		int idx = s.setting.getOrDefault(d.k, 0);
		if (player.isSecondaryUseActive()) {
			idx = (idx + 1) % list.size();
			s.setting.put(d.k, idx);
			say(player, "mechatronics.setting.next", setting(list.get(idx).id()));
			player.playSound(SoundEvents.UI_BUTTON_CLICK.value(), 0.4F, 1.4F);
			return;
		}
		String id = list.get(idx).id();
		// Turning the other way would leave the part where it is now in the wrong place: only at rest.
		if (id.equals("direction") && d.pose != 0) {
			say(player, "mechatronics.at_rest");
			return;
		}
		d.s.add(id, Rules.cycle(d.k, d.s, id));
		Devices.touch(level.getServer());
		say(player, "mechatronics.setting", setting(id), value(id, d.s.get(id)));
		player.playSound(SoundEvents.UI_BUTTON_CLICK.value(), 0.4F, 1F);
	}

	/** pos is null when clicking the air. */
	public static void linker(ServerLevel level, BlockPos pos, Player player) {
		Selection s = of(player);
		Device d = pos == null ? null : Devices.at(level, pos);
		if (pos == null || player.isSecondaryUseActive() && d == null) {
			s.source = null;
			s.corner = null;
			s.box = null;
			say(player, "mechatronics.cleared");
			return;
		}
		DeviceData data = DeviceData.of(level.getServer());
		if (d != null) {
			String key = Devices.key(level, pos);
			if (d.actuator() && player.isSecondaryUseActive()) {
				if (d.pose != 0) {
					say(player, "mechatronics.at_rest");
					return;
				}
				d.box = null;
				data.setDirty();
				say(player, "mechatronics.box_cleared");
				return;
			}
			if (d.actuator() && s.box != null && level.dimension().identifier().toString().equals(s.cornerDim)) {
				if (d.pose != 0) {
					say(player, "mechatronics.at_rest");
					return;
				}
				BlockPos a = s.box[0], b = s.box[1];
				d.box = new int[] {
					Math.min(a.getX(), b.getX()) - pos.getX(), Math.min(a.getY(), b.getY()) - pos.getY(), Math.min(a.getZ(), b.getZ()) - pos.getZ(),
					Math.max(a.getX(), b.getX()) - pos.getX(), Math.max(a.getY(), b.getY()) - pos.getY(), Math.max(a.getZ(), b.getZ()) - pos.getZ(),
				};
				data.setDirty();
				s.box = null;
				s.corner = null;
				player.playSound(SoundEvents.EXPERIENCE_ORB_PICKUP, 0.4F, 1F);
				say(player, "mechatronics.box_set");
				return;
			}
			Device source = s.source == null ? null : data.get(s.source);
			if (source != null && !s.source.equals(key) && Devices.canLink(source, d)) {
				if (!Devices.inLinkRange(s.source, key)) {
					say(player, "mechatronics.too_far", Rules.LINK_RANGE);
					return;
				}
				boolean had = source.links.remove(key);
				if (!had) source.links.add(key);
				data.setDirty();
				player.playSound(had ? SoundEvents.ITEM_PICKUP : SoundEvents.EXPERIENCE_ORB_PICKUP, 0.4F, 1F);
				say(player, had ? "mechatronics.unlinked" : "mechatronics.linked");
				return;
			}
			if (d.k.equals("controller") || d.k.equals("sensor")) {
				if (key.equals(s.source)) {
					s.source = null;
					say(player, "mechatronics.cleared");
					return;
				}
				s.source = key;
				player.playSound(SoundEvents.UI_BUTTON_CLICK.value(), 0.4F, 1F);
				say(player, "mechatronics.source", name(d.k));
				return;
			}
			say(player, "mechatronics.cant_link");
			return;
		}
		// Any other block: corners of a box.
		String dim = level.dimension().identifier().toString();
		if (s.corner == null || s.box != null) {
			s.corner = pos.immutable();
			s.cornerDim = dim;
			s.box = null;
			say(player, "mechatronics.corner1");
			return;
		}
		BlockPos a = s.corner;
		long size = (long) (Math.abs(a.getX() - pos.getX()) + 1) * (Math.abs(a.getY() - pos.getY()) + 1) * (Math.abs(a.getZ() - pos.getZ()) + 1);
		if (!dim.equals(s.cornerDim) || size > Rules.MAX_BOX) {
			s.corner = null;
			say(player, "mechatronics.box_too_big");
			return;
		}
		s.box = new BlockPos[] {a, pos.immutable()};
		say(player, "mechatronics.corner2", size);
	}

	public static String boundController(ItemStack stack) {
		CustomData data = stack.get(DataComponents.CUSTOM_DATA);
		return data == null ? "" : data.copyTag().getStringOr("Controller", "");
	}

	/** pos is null when clicking the air. */
	public static void remote(ServerLevel level, BlockPos pos, Player player, ItemStack stack) {
		Device d = pos == null ? null : Devices.at(level, pos);
		if (d != null && player.isSecondaryUseActive() && d.k.equals("controller")) {
			String key = Devices.key(level, pos);
			CustomData.update(DataComponents.CUSTOM_DATA, stack, tag -> tag.putString("Controller", key));
			player.playSound(SoundEvents.EXPERIENCE_ORB_PICKUP, 0.4F, 1F);
			say(player, "mechatronics.remote.bound");
			return;
		}
		String key = boundController(stack);
		if (key.isEmpty()) {
			say(player, "mechatronics.remote.unbound");
			return;
		}
		Device c = DeviceData.of(level.getServer()).get(key);
		if (c == null || !key.startsWith(level.dimension().identifier() + "|")) {
			say(player, "mechatronics.remote.gone");
			return;
		}
		Devices.trigger(key, c, null);
		player.playSound(SoundEvents.UI_BUTTON_CLICK.value(), 0.4F, 1.8F);
	}

	/** Right-click on a device with an empty hand (or any other item). */
	public static void useByHand(ServerLevel level, BlockPos pos, Player player) {
		Device d = Devices.at(level, pos);
		if (d == null) return;
		String key = Devices.key(level, pos);
		if (d.actuator()) Devices.setActive(level.getServer(), d, !d.active);
		else if (d.k.equals("controller")) Devices.trigger(key, d, null);
		player.playSound(SoundEvents.UI_BUTTON_CLICK.value(), 0.4F, 1F);
		if (d.k.equals("sensor")) say(player, "mechatronics.status", value("range", d.s.get("range")), value("target", d.s.get("target")));
		else if (d.k.equals("controller")) say(player, "mechatronics.status", value("program", d.s.get("program")), Component.translatable("mechatronics.links", d.links.size()));
		else say(player, "mechatronics.status", name(d.k), Component.translatable(d.active ? "mechatronics.state.open" : "mechatronics.state.closed"));
	}
}
