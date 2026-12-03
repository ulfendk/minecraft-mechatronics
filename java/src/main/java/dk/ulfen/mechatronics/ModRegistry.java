package dk.ulfen.mechatronics;

import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;

import dk.ulfen.mechatronics.block.ActuatorBlock;
import dk.ulfen.mechatronics.block.DeviceBlock;
import dk.ulfen.mechatronics.block.RodBlock;
import dk.ulfen.mechatronics.block.SensorBlock;
import dk.ulfen.mechatronics.block.ToothBlock;
import dk.ulfen.mechatronics.device.Kit;
import dk.ulfen.mechatronics.device.Rules;
import dk.ulfen.mechatronics.item.HandbookItem;
import dk.ulfen.mechatronics.item.KitItem;
import dk.ulfen.mechatronics.item.ToolItem;
import net.fabricmc.fabric.api.creativetab.v1.FabricCreativeModeTab;
import net.fabricmc.fabric.api.gamerule.v1.GameRuleBuilder;
import com.mojang.serialization.Codec;
import net.minecraft.core.Registry;
import net.minecraft.core.component.DataComponentType;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.CreativeModeTab;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.equipment.ArmorMaterial;
import net.minecraft.world.item.equipment.ArmorType;
import net.minecraft.world.item.equipment.EquipmentAsset;
import net.minecraft.world.item.equipment.EquipmentAssets;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.tags.TagKey;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.gamerules.GameRule;
import net.minecraft.world.level.gamerules.GameRuleCategory;
import net.minecraft.world.level.material.MapColor;

/** Everything the mod adds to the game registries. */
public final class ModRegistry {
	public static final String MOD_ID = "mechatronics";

	/** Device blocks and the kind of device each is. */
	public static final Map<Block, String> DEVICE_KINDS = new HashMap<>();
	/** The mod's building blocks, which moving parts may take along. */
	public static final Set<Block> DECOR = new LinkedHashSet<>();
	public static final Set<Item> TOOLS = new LinkedHashSet<>();
	private static final List<Item> TAB = new java.util.ArrayList<>();

	public static Block HINGE, TURNTABLE, LINEAR_ACTUATOR, CONTROLLER, SENSOR, ROD, SHARK_TOOTH, STEEL_PLATE, HAZARD_PLATE;
	public static Item WRENCH, LINKER, REMOTE, HANDBOOK;
	/** One item per kit, by kit id. */
	public static final Map<String, Item> KITS = new java.util.LinkedHashMap<>();
	public static GameRule<Boolean> MOVING_RULE, BITE_RULE, HELMET_EATING;
	public static Item MUNCHER_HELMET;
	/** Which look (level) the Muncher Helmet shows: set on the worn helmet to its wearer's level (Muncher.dress). */
	public static DataComponentType<Integer> MUNCHER_LOOK;

	/** The Muncher Helmet: iron-helmet protection, its own look, repaired with steel plates. */
	private static final ResourceKey<EquipmentAsset> MUNCHER_ASSET = ResourceKey.create(EquipmentAssets.ROOT_ID, Identifier.fromNamespaceAndPath("mechatronics", "muncher"));
	private static final ArmorMaterial MUNCHER_MATERIAL = new ArmorMaterial(25,
		Map.of(ArmorType.HELMET, 2, ArmorType.CHESTPLATE, 0, ArmorType.LEGGINGS, 0, ArmorType.BOOTS, 0), 9,
		SoundEvents.ARMOR_EQUIP_IRON, 0.0F, 0.0F, TagKey.create(Registries.ITEM, Identifier.fromNamespaceAndPath("mechatronics", "repairs_muncher_helmet")), MUNCHER_ASSET);

	private ModRegistry() {}

	public static Identifier id(String path) {
		return Identifier.fromNamespaceAndPath(MOD_ID, path);
	}

	static void register() {
		MUNCHER_LOOK = Registry.register(BuiltInRegistries.DATA_COMPONENT_TYPE, id("muncher_look"),
			DataComponentType.<Integer>builder().persistent(Codec.intRange(0, 5)).networkSynchronized(ByteBufCodecs.VAR_INT).build());
		Rules.load();
		MOVING_RULE = GameRuleBuilder.forBoolean(true).category(GameRuleCategory.MISC).buildAndRegister(id("block_moving"));
		BITE_RULE = GameRuleBuilder.forBoolean(true).category(GameRuleCategory.MISC).buildAndRegister(id("moving_parts_hurt"));
		HELMET_EATING = GameRuleBuilder.forBoolean(true).category(GameRuleCategory.MISC).buildAndRegister(id("helmet_eating"));

		HINGE = block("hinge", ActuatorBlock::new, MapColor.COLOR_ORANGE, "hinge");
		TURNTABLE = block("turntable", ActuatorBlock::new, MapColor.COLOR_BLUE, "turntable");
		LINEAR_ACTUATOR = block("linear_actuator", ActuatorBlock::new, MapColor.COLOR_YELLOW, "linear_actuator");
		CONTROLLER = block("controller", DeviceBlock::new, MapColor.COLOR_GREEN, "controller");
		SENSOR = block("sensor", SensorBlock::new, MapColor.COLOR_LIGHT_BLUE, "sensor");
		ROD = register("actuator_rod", RodBlock::new, props(MapColor.METAL).noOcclusion().strength(0.6F));
		SHARK_TOOTH = block("shark_tooth", ToothBlock::new, MapColor.QUARTZ, null);
		STEEL_PLATE = block("steel_plate", Block::new, MapColor.METAL, null);
		HAZARD_PLATE = block("hazard_plate", Block::new, MapColor.COLOR_YELLOW, null);
		DECOR.addAll(List.of(SHARK_TOOTH, STEEL_PLATE, HAZARD_PLATE));

		WRENCH = tool("wrench", p -> new ToolItem(p, ToolItem.Kind.WRENCH));
		LINKER = tool("linker", p -> new ToolItem(p, ToolItem.Kind.LINKER));
		REMOTE = tool("remote", p -> new ToolItem(p, ToolItem.Kind.REMOTE));
		HANDBOOK = item("handbook", HandbookItem::new, new Item.Properties().stacksTo(1));
		MUNCHER_HELMET = item("muncher_helmet", Item::new, new Item.Properties().humanoidArmor(MUNCHER_MATERIAL, ArmorType.HELMET));
		TAB.addAll(List.of(WRENCH, LINKER, REMOTE, HANDBOOK, MUNCHER_HELMET));
		for (String kit : Kit.all().keySet()) {
			Item i = item(kit + "_kit", p -> new KitItem(p, kit), new Item.Properties().stacksTo(1));
			KITS.put(kit, i);
			TAB.add(i);
		}

		CreativeModeTab tab = FabricCreativeModeTab.builder()
			.title(Component.translatable("itemGroup.mechatronics"))
			.icon(() -> new ItemStack(HINGE))
			.displayItems((params, out) -> TAB.forEach(out::accept))
			.build();
		Registry.register(BuiltInRegistries.CREATIVE_MODE_TAB, ResourceKey.create(Registries.CREATIVE_MODE_TAB, id("mechatronics")), tab);
	}

	private static BlockBehaviour.Properties props(MapColor color) {
		return BlockBehaviour.Properties.of().mapColor(color).strength(2.0F, 6.0F).sound(SoundType.METAL);
	}

	private static Block register(String name, Function<BlockBehaviour.Properties, Block> factory, BlockBehaviour.Properties props) {
		ResourceKey<Block> key = ResourceKey.create(Registries.BLOCK, id(name));
		return Registry.register(BuiltInRegistries.BLOCK, key, factory.apply(props.setId(key)));
	}

	private static Block block(String name, Function<BlockBehaviour.Properties, Block> factory, MapColor color, String kind) {
		BlockBehaviour.Properties p = props(color);
		if (name.equals("shark_tooth")) p = p.sound(SoundType.BONE_BLOCK).noOcclusion().strength(1.0F);
		Block b = register(name, factory, p);
		Item item = item(name, ip -> new BlockItem(b, ip), new Item.Properties().useBlockDescriptionPrefix());
		TAB.add(item);
		if (kind != null) DEVICE_KINDS.put(b, kind);
		return b;
	}

	private static Item tool(String name, Function<Item.Properties, Item> factory) {
		Item i = item(name, factory, new Item.Properties().stacksTo(1));
		TOOLS.add(i);
		return i;
	}

	private static <T extends Item> T item(String name, Function<Item.Properties, T> factory, Item.Properties props) {
		ResourceKey<Item> key = ResourceKey.create(Registries.ITEM, id(name));
		return Registry.register(BuiltInRegistries.ITEM, key, factory.apply(props.setId(key)));
	}
}
