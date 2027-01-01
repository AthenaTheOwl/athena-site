# SPDX-License-Identifier: MIT
"""Print and web subsets from the same OFL sources."""
from fontTools import subset
from fontTools.ttLib import TTFont
from look import ROOT,ART,CACHE
from hashlib import sha256
import logging
FACES=['BarlowSemiCondensed-Medium','BarlowSemiCondensed-Bold']
HASHES=['4998b693a190b76f2b11315844345a8546c1e2e6a320905507a9eed04edf8b48',
        '5bd6757e459a110da81b44532f0f43058e2dab2401688abca84f2fdbde193cbb']
URL='https://raw.githubusercontent.com/google/fonts/main/ofl/barlowsemicondensed/'
def run():
    logging.getLogger('fontTools.subset').setLevel(logging.ERROR)
    for face,digest in zip(FACES,HASHES):
        path=ROOT/'faces'/(face+'.ttf')
        assert sha256(path.read_bytes()).hexdigest()==digest
        font=TTFont(path,recalcTimestamp=False)
        opt=subset.Options()
        opt.recalc_timestamp=False
        sub=subset.Subsetter(options=opt)
        chars=set(range(32,127)) | {ord(c) for c in '’“”‘·×−→↗'}
        sub.populate(unicodes=chars)
        sub.subset(font)
        font.save(CACHE/(face+'.ttf'))
        font.flavor='woff2'
        font.save(ART/(face+'.woff2'))
if __name__=='__main__': run()
