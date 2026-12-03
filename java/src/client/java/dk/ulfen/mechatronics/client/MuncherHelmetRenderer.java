package dk.ulfen.mechatronics.client;

import java.util.ArrayList;
import java.util.List;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.mojang.blaze3d.vertex.PoseStack;
import dk.ulfen.mechatronics.ModRegistry;
import dk.ulfen.mechatronics.device.Rules;
import net.fabricmc.fabric.api.client.rendering.v1.ArmorRenderer;
import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.model.geom.PartPose;
import net.minecraft.client.model.geom.builders.CubeListBuilder;
import net.minecraft.client.model.geom.builders.LayerDefinition;
import net.minecraft.client.model.geom.builders.MeshDefinition;
import net.minecraft.client.model.geom.builders.PartDefinition;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.entity.state.HumanoidRenderState;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.Identifier;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.item.ItemStack;

/**
 * Draws the Muncher Helmet with the look of its level (src/lib/muncher_looks.mjs): the boxes come
 * from rules.json (muncher.looks), the textures from textures/entity/muncher_N.png. The same
 * boxes are the Bedrock attachables' geometry.
 */
public final class MuncherHelmetRenderer implements ArmorRenderer {
	private final List<HumanoidModel<HumanoidRenderState>> models = new ArrayList<>();
	private final List<Identifier> textures = new ArrayList<>();

	public MuncherHelmetRenderer() {
		JsonObject muncher = Rules.read("/mechatronics/rules.json").getAsJsonObject().getAsJsonObject("muncher");
		int level = 0;
		for (JsonElement e : muncher.getAsJsonArray("looks")) {
			models.add(new HumanoidModel<>(layer(e.getAsJsonObject()).bakeRoot()));
			textures.add(ModRegistry.id("textures/entity/muncher_" + level++ + ".png"));
		}
	}

	/** A humanoid model with nothing but the look's boxes on its head. */
	private static LayerDefinition layer(JsonObject look) {
		MeshDefinition mesh = new MeshDefinition();
		PartDefinition root = mesh.getRoot();
		CubeListBuilder cubes = CubeListBuilder.create();
		for (JsonElement e : look.getAsJsonArray("boxes")) {
			JsonObject b = e.getAsJsonObject();
			var from = b.getAsJsonArray("from");
			var size = b.getAsJsonArray("size");
			var uv = b.getAsJsonArray("uv");
			cubes.texOffs(uv.get(0).getAsInt(), uv.get(1).getAsInt())
				.addBox(from.get(0).getAsFloat(), from.get(1).getAsFloat(), from.get(2).getAsFloat(), size.get(0).getAsFloat(), size.get(1).getAsFloat(), size.get(2).getAsFloat());
		}
		PartDefinition head = root.addOrReplaceChild("head", cubes, PartPose.ZERO);
		head.addOrReplaceChild("hat", CubeListBuilder.create(), PartPose.ZERO);
		for (String part : List.of("body", "right_arm", "left_arm", "right_leg", "left_leg")) root.addOrReplaceChild(part, CubeListBuilder.create(), PartPose.ZERO);
		return LayerDefinition.create(mesh, look.get("width").getAsInt(), look.get("height").getAsInt());
	}

	@Override
	public void render(PoseStack matrices, SubmitNodeCollector collector, ItemStack stack, HumanoidRenderState state, EquipmentSlot slot, int light, HumanoidModel<HumanoidRenderState> context) {
		if (slot != EquipmentSlot.HEAD) return;
		int look = Math.clamp(stack.getOrDefault(ModRegistry.MUNCHER_LOOK, 0), 0, models.size() - 1);
		ArmorRenderer.submitTransformCopyingModel(context, state, models.get(look), state, false, collector, matrices,
			RenderTypes.armorCutoutNoCull(textures.get(look)), light, OverlayTexture.NO_OVERLAY, state.outlineColor);
	}
}
