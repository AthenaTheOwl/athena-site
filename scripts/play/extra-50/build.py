# SPDX-License-Identifier: MIT
"""Rebuild every media file for this one case using the checked-in scripts."""
import imageio_ffmpeg as ff
import os
import subprocess
import sys
from look import ROOT,CACHE,ART
import typecase, score

os.chdir(ROOT)
if not __debug__ or sys.version_info[:3] != (3,13,12):
    raise SystemExit("Use the pinned Python environment.")
CACHE.mkdir(exist_ok=True)
ART.mkdir(parents=True,exist_ok=True)
typecase.run()
for name in ('models','harbour'):
    subprocess.run([sys.executable,'-B',name+'.py'],check=True)
score.write(CACHE/'score.wav')
assert ff.get_ffmpeg_version().startswith('7.1')
subprocess.run([ff.get_ffmpeg_exe(),'-loglevel','error','-y','-i',str(CACHE/'score.wav'),
                '-c:a','aac','-b:a','96k',str(ART/'clockwork.m4a')],check=True)
subprocess.run(['node','media.mjs','--write'],check=True)
