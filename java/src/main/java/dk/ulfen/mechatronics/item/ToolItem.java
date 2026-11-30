package dk.ulfen.mechatronics.item;

import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.context.UseOnContext;
import net.minecraft.world.level.Level;

/** The wrench, the linker and the remote. */
public class ToolItem extends Item {
	public enum Kind { WRENCH, LINKER, REMOTE }

	private final Kind kind;

	public ToolItem(Properties props, Kind kind) {
		super(props);
		this.kind = kind;
	}

	@Override
	public InteractionResult useOn(UseOnContext ctx) {
		Player player = ctx.getPlayer();
		if (player == null) return InteractionResult.PASS;
		if (ctx.getLevel() instanceof ServerLevel level) {
			switch (kind) {
				case WRENCH -> Tools.wrench(level, ctx.getClickedPos(), player);
				case LINKER -> Tools.linker(level, ctx.getClickedPos(), player);
				case REMOTE -> Tools.remote(level, ctx.getClickedPos(), player, ctx.getItemInHand());
			}
		}
		return InteractionResult.SUCCESS;
	}

	@Override
	public InteractionResult use(Level level, Player player, InteractionHand hand) {
		if (kind == Kind.WRENCH) return InteractionResult.PASS;
		if (level instanceof ServerLevel server) {
			if (kind == Kind.LINKER) Tools.linker(server, null, player);
			else Tools.remote(server, null, player, player.getItemInHand(hand));
		}
		return InteractionResult.SUCCESS;
	}
}
