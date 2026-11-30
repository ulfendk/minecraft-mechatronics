package dk.ulfen.mechatronics.block;

import dk.ulfen.mechatronics.device.Devices;
import dk.ulfen.mechatronics.item.Tools;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.BlockHitResult;

/** A block with a device record: actuators, the controller and the sensor. */
public class DeviceBlock extends Block {
	public DeviceBlock(Properties props) {
		super(props);
	}

	@Override
	protected void onPlace(BlockState state, Level level, BlockPos pos, BlockState old, boolean moved) {
		super.onPlace(state, level, pos, old, moved);
		if (level instanceof ServerLevel server && !old.is(state.getBlock())) Devices.at(server, pos);
	}

	@Override
	protected InteractionResult useItemOn(ItemStack stack, BlockState state, Level level, BlockPos pos, Player player, InteractionHand hand, BlockHitResult hit) {
		// The wrench, linker and remote do their own thing (Item.useOn), and a block in hand is
		// placed against the device as usual (that is how its moving part gets built).
		if (!stack.isEmpty()) return InteractionResult.PASS;
		return InteractionResult.TRY_WITH_EMPTY_HAND;
	}

	@Override
	protected InteractionResult useWithoutItem(BlockState state, Level level, BlockPos pos, Player player, BlockHitResult hit) {
		if (level instanceof ServerLevel server) Tools.useByHand(server, pos, player);
		return InteractionResult.SUCCESS;
	}
}
