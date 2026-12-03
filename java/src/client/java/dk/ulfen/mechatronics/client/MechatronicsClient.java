package dk.ulfen.mechatronics.client;

import dk.ulfen.mechatronics.ModRegistry;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.rendering.v1.ArmorRenderer;

/** Blocks render from their generated models, moving parts as block displays; the Muncher Helmet grows with its level. */
public class MechatronicsClient implements ClientModInitializer {
	@Override
	public void onInitializeClient() {
		ArmorRenderer.register(context -> new MuncherHelmetRenderer(), ModRegistry.MUNCHER_HELMET);
	}
}
