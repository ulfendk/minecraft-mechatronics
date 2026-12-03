package dk.ulfen.mechatronics.device;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import dk.ulfen.mechatronics.ModRegistry;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Holder;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.network.protocol.game.ClientboundSetSubtitleTextPacket;
import net.minecraft.network.protocol.game.ClientboundSetTitleTextPacket;
import net.minecraft.network.protocol.game.ClientboundSetTitlesAnimationPacket;
import net.minecraft.resources.Identifier;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.effect.MobEffect;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.ai.attributes.AttributeInstance;
import net.minecraft.world.entity.ai.attributes.AttributeModifier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;

/**
 * The Muncher Helmet (src/lib/muncher.mjs, in rules.json): wear it and hold sneak, with no block
 * in your hand, and it eats the block you look at. Blocks feed you, ores give experience, and the
 * more you eat, the better you get. The same rules as scripts/muncher.js on Bedrock.
 */
public final class Muncher {
	private Muncher() {}

	public record Level(int at, int bite, List<Map.Entry<String, Integer>> effects) {}

	public static double REACH;
	public static final List<Level> LEVELS = new ArrayList<>();
	private static final List<Map.Entry<Pattern, Double>> FOOD = new ArrayList<>();
	private static final List<Map.Entry<Pattern, Integer>> XP = new ArrayList<>();
	private static final Identifier HEALTH = ModRegistry.id("muncher_health");

	/** Not saved: ticks to the next bite, food not yet given, whether we gave effects. */
	private static final class Live {
		int wait;
		double food;
		boolean effects;
	}

	private static final Map<UUID, Live> LIVE = new HashMap<>();

	static void load(JsonObject m) {
		REACH = m.get("reach").getAsDouble();
		for (JsonElement e : m.getAsJsonArray("levels")) {
			JsonObject o = e.getAsJsonObject();
			List<Map.Entry<String, Integer>> effects = new ArrayList<>();
			for (JsonElement f : o.getAsJsonArray("effects")) effects.add(Map.entry(f.getAsJsonArray().get(0).getAsString(), f.getAsJsonArray().get(1).getAsInt()));
			LEVELS.add(new Level(o.get("at").getAsInt(), o.get("bite").getAsInt(), effects));
		}
		for (JsonElement e : m.getAsJsonArray("food")) FOOD.add(Map.entry(Pattern.compile("^(" + e.getAsJsonArray().get(0).getAsString() + ")$"), e.getAsJsonArray().get(1).getAsDouble()));
		for (JsonElement e : m.getAsJsonArray("xp")) XP.add(Map.entry(Pattern.compile("^(" + e.getAsJsonArray().get(0).getAsString() + ")$"), e.getAsJsonArray().get(1).getAsInt()));
	}

	private static String bare(BlockState state) {
		return BuiltInRegistries.BLOCK.getKey(state.getBlock()).getPath();
	}

	public static double foodOf(BlockState state) {
		String id = bare(state);
		for (var e : FOOD) if (e.getKey().matcher(id).matches()) return e.getValue();
		return 0;
	}

	public static int xpOf(BlockState state) {
		String id = bare(state);
		for (var e : XP) if (e.getKey().matcher(id).matches()) return e.getValue();
		return 0;
	}

	public static int levelOf(int count) {
		int level = 0;
		for (int i = 0; i < LEVELS.size(); i++) if (count >= LEVELS.get(i).at()) level = i;
		return level;
	}

	public static int toNext(int count) {
		int next = levelOf(count) + 1;
		return next < LEVELS.size() ? LEVELS.get(next).at() - count : 0;
	}

	/** May the helmet eat this block? */
	public static boolean edible(BlockState state) {
		if (state.isAir() || !state.getFluidState().isEmpty() && state.getBlock() instanceof net.minecraft.world.level.block.LiquidBlock) return false;
		if (state.hasBlockEntity() || state.getBlock().defaultDestroyTime() < 0) return false;
		Identifier id = BuiltInRegistries.BLOCK.getKey(state.getBlock());
		if (id.getNamespace().equals(ModRegistry.MOD_ID)) return ModRegistry.DECOR.contains(state.getBlock());
		return !Rules.KEEP.matcher(id.getPath()).matches();
	}

	/** The helmet grows with its wearer: shows the look of the wearer's level (MuncherHelmetRenderer). */
	public static boolean dress(ServerPlayer player, int level) {
		var helmet = player.getItemBySlot(EquipmentSlot.HEAD);
		if (!helmet.is(ModRegistry.MUNCHER_HELMET) || helmet.getOrDefault(ModRegistry.MUNCHER_LOOK, 0) == level) return false;
		if (level == 0) helmet.remove(ModRegistry.MUNCHER_LOOK);
		else helmet.set(ModRegistry.MUNCHER_LOOK, level);
		return true;
	}

	public static boolean wearing(ServerPlayer player) {
		return player.getItemBySlot(EquipmentSlot.HEAD).is(ModRegistry.MUNCHER_HELMET);
	}

	private static Holder<MobEffect> effect(String id) {
		return BuiltInRegistries.MOB_EFFECT.get(Identifier.withDefaultNamespace(id)).orElseThrow();
	}

	/** The level's effects while the helmet is worn. Extra hearts are a health modifier, so topping up never takes them away. */
	private static void giveEffects(ServerPlayer player, Live s, int level) {
		int hearts = 0;
		for (var e : LEVELS.get(level).effects()) {
			if (e.getKey().equals("health_boost")) {
				hearts = 4 * (e.getValue() + 1);
				continue;
			}
			player.addEffect(new MobEffectInstance(effect(e.getKey()), 300, e.getValue(), true, false));
		}
		setHealth(player, hearts);
		s.effects = level > 0;
	}

	private static void takeEffects(ServerPlayer player, Live s, int level) {
		for (var e : LEVELS.get(level).effects()) if (!e.getKey().equals("health_boost")) player.removeEffect(effect(e.getKey()));
		setHealth(player, 0);
		s.effects = false;
	}

	private static void setHealth(ServerPlayer player, int extra) {
		AttributeInstance max = player.getAttribute(Attributes.MAX_HEALTH);
		if (max == null) return;
		AttributeModifier have = max.getModifier(HEALTH);
		if (have != null && have.amount() == extra) return;
		if (have != null) max.removeModifier(HEALTH);
		if (extra > 0) max.addTransientModifier(new AttributeModifier(HEALTH, extra, AttributeModifier.Operation.ADD_VALUE));
		if (player.getHealth() > player.getMaxHealth()) player.setHealth(player.getMaxHealth());
	}

	public static boolean allowed(ServerLevel level) {
		return level.getGameRules().get(ModRegistry.HELMET_EATING);
	}

	/** Every 2 ticks (Devices.tick): every player wearing the helmet. */
	public static void tick(MinecraftServer server, int tick) {
		for (ServerPlayer player : server.getPlayerList().getPlayers()) tick(player, tick);
	}

	public static void tick(ServerPlayer player, int tick) {
		Live s = LIVE.computeIfAbsent(player.getUUID(), u -> new Live());
		MuncherData data = MuncherData.of(player.level().getServer());
		int count = data.get(player.getUUID());
		int level = levelOf(count);
		if (!wearing(player)) {
			if (s.effects) takeEffects(player, s, level);
			return;
		}
		if (tick % 20 == 0) {
			giveEffects(player, s, level);
			dress(player, level);
		}
		s.wait -= 2;
		if (!player.isShiftKeyDown() || s.wait > 0 || player.isSpectator() || !player.mayBuild()) return;
		if (player.getMainHandItem().getItem() instanceof BlockItem) return; // sneaking to place a block
		ServerLevel world = player.level();
		if (!allowed(world)) return;
		HitResult hit = player.pick(REACH, 1F, false);
		if (!(hit instanceof BlockHitResult bh) || hit.getType() != HitResult.Type.BLOCK) return;
		BlockPos pos = bh.getBlockPos();
		if (!world.mayInteract(player, pos)) return;
		BlockState state = world.getBlockState(pos);
		if (!edible(state)) return;
		world.levelEvent(2001, pos, Block.getId(state)); // the block's breaking particles and sound
		world.removeBlock(pos, false);
		world.playSound(null, pos, SoundEvents.GENERIC_EAT.value(), SoundSource.PLAYERS, 0.8F, 0.7F + world.getRandom().nextFloat() * 0.3F);
		s.wait = LEVELS.get(level).bite();
		s.food += foodOf(state);
		if (s.food >= 1) {
			int points = (int) Math.floor(s.food);
			s.food -= points;
			player.addEffect(new MobEffectInstance(MobEffects.SATURATION, 1, points - 1, false, false));
		}
		int xp = xpOf(state);
		if (xp > 0) player.giveExperiencePoints(xp);
		int now = count + 1;
		data.set(player.getUUID(), now);
		int next = toNext(now);
		player.sendOverlayMessage(next > 0
			? Component.translatable("mechatronics.munch.status", now, levelOf(now), next)
			: Component.translatable("mechatronics.munch.status_top", now, levelOf(now)));
		int reached = levelOf(now);
		if (reached > level) {
			player.connection.send(new ClientboundSetTitlesAnimationPacket(5, 50, 15));
			player.connection.send(new ClientboundSetSubtitleTextPacket(Component.translatable("mechatronics.munch.level." + reached)));
			player.connection.send(new ClientboundSetTitleTextPacket(Component.translatable("mechatronics.munch.level", reached)));
			world.playSound(null, player.blockPosition(), SoundEvents.PLAYER_LEVELUP, SoundSource.PLAYERS, 1F, 1F);
			giveEffects(player, s, reached);
			if (dress(player, reached)) world.sendParticles(net.minecraft.core.particles.ParticleTypes.TOTEM_OF_UNDYING, player.getX(), player.getEyeY() + 0.4, player.getZ(), 30, 0.3, 0.3, 0.3, 0.3);
		}
	}

	public static void forget(UUID player) {
		LIVE.remove(player);
	}
}
