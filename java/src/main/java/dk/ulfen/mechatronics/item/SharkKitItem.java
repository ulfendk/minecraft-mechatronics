package dk.ulfen.mechatronics.item;

import dk.ulfen.mechatronics.device.Kit;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.context.UseOnContext;

/** Builds the shark (src/kit.mjs) on the ground in front of the player, its mouth towards them. */
public class SharkKitItem extends Item {
	public SharkKitItem(Properties props) {
		super(props);
	}

	@Override
	public InteractionResult useOn(UseOnContext ctx) {
		if (ctx.getClickedFace() != Direction.UP) return InteractionResult.FAIL;
		if (!(ctx.getLevel() instanceof ServerLevel level)) return InteractionResult.SUCCESS;
		Player player = ctx.getPlayer();
		Direction forward = player != null ? player.getDirection() : Direction.SOUTH;
		if (Kit.build(level, ctx.getClickedPos().above(), forward) == null) {
			if (player != null) player.sendOverlayMessage(Component.translatable("mechatronics.kit.no_room"));
			return InteractionResult.FAIL;
		}
		if (player != null) player.sendOverlayMessage(Component.translatable("mechatronics.kit.built"));
		ctx.getItemInHand().consume(1, player);
		return InteractionResult.SUCCESS_SERVER;
	}
}
