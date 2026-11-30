package dk.ulfen.mechatronics.mixin;

import com.mojang.math.Transformation;
import net.minecraft.world.entity.Display;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Invoker;

/** Moving a display smoothly: a new transformation, interpolated over a few ticks. */
@Mixin(Display.class)
public interface DisplayAccessor {
	@Invoker("setTransformation")
	void mechatronics$setTransformation(Transformation transformation);

	@Invoker("setTransformationInterpolationDuration")
	void mechatronics$setTransformationInterpolationDuration(int ticks);

	@Invoker("setTransformationInterpolationDelay")
	void mechatronics$setTransformationInterpolationDelay(int ticks);

	@Invoker("setBrightnessOverride")
	void mechatronics$setBrightnessOverride(net.minecraft.util.Brightness brightness);

	@Invoker("setViewRange")
	void mechatronics$setViewRange(float range);
}
