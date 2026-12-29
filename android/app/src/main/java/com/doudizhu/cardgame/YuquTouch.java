package com.doudizhu.cardgame;

import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Send a single, non-repeating waveform so UI frame drops cannot stretch a combo. */
@CapacitorPlugin(name = "YuquTouch")
public class YuquTouch extends Plugin {
    private Vibrator motor() {
        return (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
    }

    @PluginMethod public void pulse(PluginCall call) {
        try {
            Vibrator v = motor();
            if (v == null || !v.hasVibrator()) {
                call.resolve();
                return;
            }
            JSArray timing = call.getArray("timing");
            JSArray gain = call.getArray("gain");
            if (timing == null || gain == null || timing.length() != gain.length()
                    || timing.length() < 1 || timing.length() > 15) {
                call.reject("Invalid pulse");
                return;
            }
            int total = 0;
            long[] ms = new long[timing.length()];
            int[] levels = new int[ms.length];
            for (int i = 0; i < ms.length; ++i) {
                int duration = timing.getInt(i);
                if (duration <= 0 || duration > 200 || (total += duration) > 750) {
                    call.reject("Invalid duration");
                    return;
                }
                ms[i] = duration;
                levels[i] = (i % 2 == 0) ? Math.max(1, Math.min(255, gain.getInt(i))) : 0;
            }
            if (Build.VERSION.SDK_INT >= 26) {
                v.vibrate(VibrationEffect.createWaveform(ms, levels, -1));
            } else {
                long[] legacy = new long[ms.length + 1];
                System.arraycopy(ms, 0, legacy, 1, ms.length);
                v.vibrate(legacy, -1);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Haptics unavailable");
        }
    }

    @PluginMethod public void stop(PluginCall call) {
        try {
            Vibrator v = motor();
            if (v != null) v.cancel();
        } catch (RuntimeException ignored) {}
        call.resolve();
    }

    @Override protected void handleOnPause() {
        try {
            Vibrator v = motor();
            if (v != null) v.cancel();
        } catch (RuntimeException ignored) {}
        super.handleOnPause();
    }
}
