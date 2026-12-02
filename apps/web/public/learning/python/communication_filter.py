"""Signals and Systems browser project. Runs with NumPy and Matplotlib."""
import numpy as np
import matplotlib.pyplot as plt

fs = 1000
t = np.arange(fs) / fs
signal = np.sin(2 * np.pi * 20 * t) + 0.4 * np.sin(2 * np.pi * 180 * t)
figure, axes = plt.subplots(2, 1, figsize=(9, 6), constrained_layout=True)
axes[0].plot(t[:200], signal[:200], label="Input")
frequencies = np.fft.rfftfreq(fs, 1 / fs)
axes[1].plot(frequencies, np.abs(np.fft.rfft(signal)) * 2 / fs, label="Input")

for length in (5, 21):
    kernel = np.ones(length) / length
    output = np.convolve(signal, kernel, mode="full")[:len(signal)]
    def gain(frequency):
        return abs(np.sum(kernel * np.exp(-2j * np.pi * frequency * np.arange(length) / fs)))
    print(f"N={length}: gain(20 Hz)={gain(20):.4f}, gain(180 Hz)={gain(180):.4f}, delay={(length-1)/(2*fs)*1000:.1f} ms")
    axes[0].plot(t[:200], output[:200], label=f"FIR N={length}")
    axes[1].plot(frequencies, np.abs(np.fft.rfft(output)) * 2 / fs, label=f"FIR N={length}")

axes[0].set_xlabel("Time (s)")
axes[0].set_ylabel("Amplitude")
axes[1].set_xlabel("Frequency (Hz)")
axes[1].set_ylabel("Amplitude spectrum")
for axis in axes:
    axis.legend()
    axis.grid(True, alpha=0.25)
plt.show()
