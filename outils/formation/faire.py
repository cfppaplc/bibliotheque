# Sous-titres incrustés + MP4 léger (H.264, CRF 30, veryfast) + affiche JPEG
import json, sys, subprocess, textwrap, os
OUT = "/tmp/form/out"; FONT = "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf"
for nom in sys.argv[1:]:
    J = json.load(open(f"{OUT}/{nom}.json")); caps = J["caps"] if isinstance(J, dict) else J; debut = J.get("debut", 0) if isinstance(J, dict) else 0; f = []
    for i, c in enumerate(caps[:-1]):
        if not c["texte"]: continue
        a, b = c["t"], caps[i + 1]["t"] + .2
        tf = f"{OUT}/{nom}-c{i}.txt"; open(tf, "w").write("\n".join(textwrap.wrap(c["texte"], 62)))
        f.append(f"drawtext=fontfile='{FONT}':textfile='{tf}':fontsize=27:fontcolor=white:line_spacing=8:box=1:boxcolor=0x1E2A44@0.9:boxborderw=18:text_align=C:x=(w-text_w)/2:y=h-text_h-46:enable='between(t,{a:.2f},{b:.2f})'")
    vf = ",".join(f) if f else "null"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{debut:.2f}", "-i", f"{OUT}/{nom}.webm", "-vf", vf + ",format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "30", "-movflags", "+faststart", "-an", f"{OUT}/{nom}.tmp.mp4"], check=True)
    os.replace(f"{OUT}/{nom}.tmp.mp4", f"{OUT}/{nom}.mp4")
    print(nom, os.path.getsize(f"{OUT}/{nom}.mp4") // 1024, "Ko")
