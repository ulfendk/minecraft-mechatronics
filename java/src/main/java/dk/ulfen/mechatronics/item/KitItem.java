package dk.ulfen.mechatronics.item;

import dk.ulfen.mechatronics.device.Kit;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.context.UseOnContext;

/** Builds a kit (src/kits/) on the ground in front of the player, facing away from them. */
public class KitItem extends Item {
	private final String kit;

	public KitItem(Properties props, String kit) {
		super(props);
		this.kit = kit;
	}

	@Override
	public InteractionResult useOn(UseOnContext ctx) {
		if (ctx.getClickedFace() != Direction.UP) return InteractionResult.FAIL;
		if (!(ctx.getLevel() instanceof ServerLevel level)) return InteractionResult.SUCCESS;
		Player player = ctx.getPlayer();
		Direction forward = player != null ? player.getDirection() : Direction.SOUTH;
		if (Kit.build(level, kit, ctx.getClickedPos().above(), forward) == null) {
			if (player != null) player.sendOverlayMessage(Component.translatable("mechatronics.kit.no_room", Kit.size(kit)));
			return InteractionResult.FAIL;
		}
		if (player != null) player.sendOverlayMessage(Component.translatable("mechatronics.kit.built." + kit));
		ctx.getItemInHand().consume(1, player);
		return InteractionResult.SUCCESS_SERVER;
	}
}
