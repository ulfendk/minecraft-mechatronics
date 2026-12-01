package dk.ulfen.mechatronics.item;

import java.util.ArrayList;
import java.util.List;

import dk.ulfen.mechatronics.ModRegistry;
import dk.ulfen.mechatronics.device.Rules;
import net.minecraft.ChatFormatting;
import net.minecraft.core.component.DataComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.network.Filterable;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.component.WrittenBookContent;
import net.minecraft.world.level.Level;

/** The Mechatronics Handbook: a book with a page per device and tool, in the reader's language. */
public class HandbookItem extends Item {
	private static final String GIVEN = "mechatronics.handbook_given";
	private static final List<String> BLOCK_PAGES = List.of("hinge", "turntable", "linear_actuator", "controller", "sensor");

	public HandbookItem(Item.Properties props) {
		super(props.component(DataComponents.WRITTEN_BOOK_CONTENT, content()));
	}

	private static Component title(String id) {
		if (BLOCK_PAGES.contains(id)) return Component.translatable("block.mechatronics." + id);
		if (id.equals("rules") || id.equals("kits")) return Component.translatable("mechatronics.page_title." + id);
		return Component.translatable("item.mechatronics." + id);
	}

	private static WrittenBookContent content() {
		List<Filterable<Component>> pages = new ArrayList<>();
		pages.add(Filterable.passThrough(Component.empty()
			.append(Component.translatable("mechatronics.handbook.title").withStyle(ChatFormatting.BOLD))
			.append("\n\n").append(Component.translatable("mechatronics.handbook.intro"))));
		for (var e : Rules.PAGES.entrySet()) {
			MutableComponent page = Component.empty().append(title(e.getKey()).copy().withStyle(ChatFormatting.BOLD));
			for (int n = 0; n < e.getValue(); n++) page.append("\n\n").append(Component.translatable("mechatronics.page." + e.getKey() + "." + n));
			pages.add(Filterable.passThrough(page));
		}
		return new WrittenBookContent(Filterable.passThrough("Mechatronics Handbook"), "Mechatronics", 0, pages, true);
	}

	@Override
	public InteractionResult use(Level level, Player player, InteractionHand hand) {
		if (player instanceof ServerPlayer sp) sp.openItemGui(player.getItemInHand(hand), hand);
		return InteractionResult.SUCCESS;
	}

	/** Gives a player the handbook the first time they join a world with the mod. */
	public static void giveOnce(ServerPlayer player) {
		if (player.entityTags().contains(GIVEN)) return;
		player.addTag(GIVEN);
		player.getInventory().add(new ItemStack(ModRegistry.HANDBOOK));
		player.sendSystemMessage(Component.translatable("mechatronics.handbook.welcome"));
	}
}
