package dk.ulfen.mechatronics.test;

import dk.ulfen.mechatronics.ModRegistry;
import dk.ulfen.mechatronics.device.DeviceData;
import dk.ulfen.mechatronics.device.Devices;
import dk.ulfen.mechatronics.device.Kit;
import dk.ulfen.mechatronics.device.Muncher;
import dk.ulfen.mechatronics.device.MuncherData;
import net.fabricmc.fabric.api.client.gametest.v1.FabricClientGameTest;
import net.fabricmc.fabric.api.client.gametest.v1.context.ClientGameTestContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestServerContext;
import net.fabricmc.fabric.api.client.gametest.v1.context.TestSingleplayerContext;
import net.minecraft.client.CameraType;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.entity.EquipmentSlot;

/**
 * Starts a real client, builds the shark and screenshots it with its mouth open, while the jaw
 * snaps shut (block displays mid-swing) and shut, then wears the Muncher Helmet at every level and
 * screenshots it from the front (screenshots land in build/run/clientGameTest/screenshots).
 */
public class MechatronicsClientGameTest implements FabricClientGameTest {
	@Override
	public void runTest(ClientGameTestContext context) {
		try (TestSingleplayerContext world = context.worldBuilder().create()) {
			TestServerContext server = world.getServer();
			server.runCommand("time set noon");
			server.runCommand("weather clear");
			server.runCommand("gamerule advance_time false");
			server.runCommand("gamerule spawn_mobs false");
			server.runCommand("gamemode creative @a");
			server.runCommand("fill -20 -60 -20 20 -40 40 minecraft:air");
			context.waitTicks(40);
			String[] keys = new String[2];
			server.runOnServer(s -> {
				var b = Kit.build(s.overworld(), "shark", new BlockPos(0, -60, 8), Direction.SOUTH);
				if (b == null) throw new AssertionError("No room for the shark");
				keys[0] = b.get("jaw");
				keys[1] = b.get("controller");
			});
			// Stand in front of the mouth, a little to the side, looking at the shark.
			server.runCommand("tp @a -9 -56 -4 -35 15");
			context.waitTicks(60);
			context.takeScreenshot("shark_open");
			server.runOnServer(s -> Devices.trigger(keys[1], DeviceData.of(s).get(keys[1]), null));
			context.waitTicks(3);
			context.takeScreenshot("shark_snapping");
			context.waitTicks(8);
			context.takeScreenshot("shark_shut");
			context.waitTicks(40);
			server.runOnServer(s -> {
				double pose = DeviceData.of(s).get(keys[0]).pose;
				if (pose != 45) throw new AssertionError("Jaw not open again: " + pose);
			});
			context.takeScreenshot("shark_open_again");
			// The Muncher Helmet at every level: it follows the wearer's count of blocks eaten.
			server.runCommand("tp @a 40 -60 0 0 0");
			server.runCommand("item replace entity @a armor.head with mechatronics:muncher_helmet");
			context.runOnClient(client -> {
				client.options.setCameraType(CameraType.THIRD_PERSON_FRONT);
			});
			for (int level = 0; level < Muncher.LEVELS.size(); level++) {
				int at = Muncher.LEVELS.get(level).at();
				server.runOnServer(s -> {
					for (var player : s.getPlayerList().getPlayers()) MuncherData.of(s).set(player.getUUID(), at);
				});
				context.waitTicks(30);
				int want = level;
				server.runOnServer(s -> {
					for (var player : s.getPlayerList().getPlayers()) {
						int look = player.getItemBySlot(EquipmentSlot.HEAD).getOrDefault(ModRegistry.MUNCHER_LOOK, 0);
						if (look != want) throw new AssertionError("Helmet look " + look + ", not " + want);
					}
				});
				context.takeScreenshot("helmet_" + level);
			}
			context.runOnClient(client -> {
				client.options.setCameraType(CameraType.FIRST_PERSON);
			});
		}
	}
}
