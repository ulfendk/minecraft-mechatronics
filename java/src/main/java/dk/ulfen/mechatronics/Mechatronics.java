package dk.ulfen.mechatronics;

import dk.ulfen.mechatronics.device.Devices;
import dk.ulfen.mechatronics.item.HandbookItem;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerLifecycleEvents;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerTickEvents;
import net.fabricmc.fabric.api.networking.v1.ServerPlayConnectionEvents;

public class Mechatronics implements ModInitializer {
	@Override
	public void onInitialize() {
		ModRegistry.register();
		ServerTickEvents.END_SERVER_TICK.register(Devices::tick);
		ServerLifecycleEvents.SERVER_STARTED.register(Devices::recover);
		// Moving parts are block displays while they move: put them down as blocks before saving.
		ServerLifecycleEvents.SERVER_STOPPING.register(Devices::settleAll);
		// Everyone gets a handbook the first time they join.
		ServerPlayConnectionEvents.JOIN.register((handler, sender, server) -> HandbookItem.giveOnce(handler.getPlayer()));
	}
}
