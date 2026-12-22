"""Exercise both watches using actual GBA inputs and SRAM on the release ROM.

Set MGBA_CORE to the mGBA libretro shared library. Run from games/last-clearance.
The optional --pictures flag writes screenshots to build/ using Pillow.
"""
import ctypes as c
from pathlib import Path
import struct
import sys
from retro import Console

ROM = 'LastClearance.gba'
m = Console(ROM)
ACT = [0,1,1,4,2,3,3,0,2,0,3]
KEYS = ['','r','d','dr','dd']
SESSION = m.ram+0x20000
Path('build').mkdir(exist_ok=True)

def snap(name):
    if '--pictures' in sys.argv:
        m.image('build/'+name)

def press(keys):
    m.press(keys,9)

def read(offset):
    return c.c_int.from_address(SESSION+offset).value

def schedule():
    # 0.1 main loop retains this on the IWRAM stack for the whole watch.
    return c.c_int.from_address(m.iwram+0x7d70).value

def save():
    return c.string_at(m.save,256)

def reset(data):
    c.memmove(m.save,data,len(data))
    m.reset()

def old_save(sequence=1,bank=180,days=0,nights=0):
    # Valid demo data including both alternating slot positions.
    fields=struct.pack('<7I', sequence,bank,0,days,nights,0,0)
    check=0x7109abcd
    for byte in fields:
        check=(31*check+byte)&0xffffffff
    data=bytearray(b'\xff'*256)
    pos=64*(sequence%2)
    data[pos:pos+32]=fields+struct.pack('<I',check)
    return bytes(data)

def stamp(test=True, expect=True):
    g=m.state()
    assert g[32] and g[35]==0,g
    if g[30] in (3,7) and test and not g[36]:
        press('RB')
        assert m.state()[36]==1
        snap('lab-'+str(g[30]))
    verdict=ACT[g[30]]
    press('A'+KEYS[verdict]+'A')
    assert m.state()[17]==g[17]+int(expect),(m.state(),g,verdict)
    snap('decision-'+str(verdict))
    press('A')

def watch(night):
    prior=m.state()
    press('rAAA' if night else 'AAA')
    if night:
        assert schedule()==-1
    for i in range(8 if night else 35):
        if night and i in (0,3,6):
            snap('chat-%d-%d'%(prior[4],i))
            press('dAA' if i==0 else 'B')
        if not night and i==17:
            snap('noon')
            assert read(28)>0
            press('A')
            snap('after-noon')
            press('s')
            snap('orders')
            press('s')
        assert m.state()[11]==i
        if not night and i<17: assert read(28)==0
        if i==0:
            snap('booth')
            press('AB')  # review
            press('SB')  # pause, resume
            if night: press('dAABuB')  # open, lock, return, talk, skip
        stamp()
    g=m.state()
    snap('report-'+str(night))
    assert g[11]==g[12]==g[17]==(8 if night else 35)
    assert g[1]==prior[1]+(130 if night else 155) and g[3+night]==prior[3+night]+1,g
    press('A')
    m.reset()
    assert m.state()[:8]==g[:8]
    print('Night' if night else 'Day','perfect, bank after reboot',g[1],flush=True)

def career():
    reset(b'\xff'*256)
    watch(False)
    for night in range(3):
        watch(True)
        assert c.c_ubyte.from_address(SESSION+164).value==night+1
    initial=m.state()[1]
    press('sAB')
    assert m.state()[1]==initial
    press('AA')
    assert m.state()[1]==initial-35
    press('A')
    assert m.state()[1]==initial-35
    m.reset()
    assert read(140)==1 and m.state()[1]==initial-35
    # Simulate losing the most recent demo save record.
    backup=bytearray(save())
    backup[(m.state()[0]&1)*64+28]^=1
    reset(bytes(backup))
    assert read(140)==0 and m.state()[1]==initial
    reset(old_save(bank=10))
    press('sAA')
    assert m.state()[1]==10 and read(140)==0
    reset(old_save(bank=6000,days=20,nights=15))
    assert m.state()[1:5]==(6000,0,20,15)
    press('s'+'AAd'*10+'R')
    snap('room')
    m.reset()
    assert read(140)==1023 and m.state()[1]==6000-4750,m.state()
    press('AAA')
    snap('all-items')
    print('Legacy SRAM, 3-night story, shop, backup slot and all ten purchases passed.',flush=True)

def training():
    reset(old_save())
    for action in ('A','dR',''):
        before=save()
        press('rARS')
        if action: press(action)
        else: m.run(930)
        snap('drill-'+(action or 'failure'))
        if action: assert m.state()[15]==(7 if action=='A' else 6)
        assert save()==before and m.state()[2]==0
        press('A')
        m.reset()
    print('Shutter, emergency locker, discharge and failed drill left SRAM intact.',flush=True)

def emergency():
    # Vary only human input timing to get a live incident. Do not force the event.
    original=old_save()
    for delay in range(300):
        reset(original)
        press('rAA')
        m.run(delay)
        press('A')
        if 2<=schedule()<=6: break
    else: raise AssertionError('No incident within timing search')
    where=schedule()
    for action in ('A','dR',''):
        reset(original)
        press('rAA')
        m.run(delay)
        press('A')
        assert schedule()==where
        for i in range(where):
            if i in (0,3,6): press('B')
            stamp()
        if where in (3,6): press('B')
        snap('live')
        press('S')
        if action:
            press(action)
            assert m.state()[15]==(7 if action=='A' else 6)
            snap('live-'+action)
            press('A')
            stamp()
            assert m.state()[2]==0 and m.state()[11]==where+1
        else:
            m.run(930)
            snap('replacement')
            assert m.state()[2]==1,m.state()
            press('A')
            m.reset()
            assert m.state()[1:5]==(180,1,0,0)
    print('Live shutter and locker responses resumed play. Timeout replaced officer and preserved bank.',flush=True)

def case_matrix():
    # Exercise the exact normal file generation path in the ROM. For rare files
    # only, select the RNG seed ahead of the first file. Never write a verdict,
    # traveler, active directive or breach flag to the emulator.
    import subprocess
    subprocess.run(['cc','-std=c11','-fPIC','-shared','-Isrc','src/cases.c',
                    '-o','build/sampler.so'],check=True)
    sampler=c.CDLL('./build/sampler.so')
    reset(old_save(days=24))
    press('rAA')
    entropy=m.state()[9]
    sequences={}
    for seq in range(1,500):
        desk=c.create_string_buffer(36)
        struct.pack_into('<II',desk,0,(entropy^(seq*0x85ebca6b)^0x53454339)&0xffffffff,24)
        sampler.choose_order(desk)
        sequences[struct.unpack_from('<i',desk,28)[0]]=seq
        if len(sequences)==14: break
    assert len(sequences)==14
    # First exercise the variants that require particular active directives.
    # The remaining cases are legal to generate during generic radio checks.
    targets=[(1,25),(2,14),(3,31),(4,33),(5,14),(6,14),(7,23),
             (8,34),(9,14),(10,31),(11,14),(12,14),(13,31),(14,14),(4,6),(7,7)]
    targets.extend((1,t) for t in range(35) if t not in {v for o,v in targets})
    cases=set()
    for o,t,miss in [(o,t,False) for o,t in targets]+[(1,2,True),(1,32,True),(4,6,True)]:
        reset(old_save(sequence=sequences[o],days=24))
        press('rAA')
        assert read(28)==o,(o,read(28))
        snap('guide-%d'%o)
        press('A')
        assert schedule()==-1
        baseline=c.string_at(SESSION,36)
        for seed in range(1,50000):
            sample=c.create_string_buffer(baseline)
            struct.pack_into('<I',sample,0,seed)
            if sampler.pick_type(sample)==t: break
        else: raise AssertionError((o,t))
        c.c_uint.from_address(SESSION).value=seed
        press('B')
        assert read(36)==t and read(28)==o,(o,t,read(36))
        action=0 if t<8 else 1 if t<15 else 2 if t<24 else 3 if t<32 else 4
        assert ACT[m.state()[30]]==action
        for tab in range(4):
            assert m.state()[35]==tab
            snap('case-%d-%d-%d'%(o,t,tab))
            press('R')
        if t==34:
            press('RBL')  # a negative test cannot cancel a clinic hold
        stamp(test=not miss,expect=not miss)
        cases.add(t)
    assert cases==set(range(35))
    print('ROM checks passed for all 35 scenarios, 14 directives and missed tests.',flush=True)

def queue_and_speed():
    reset(old_save())
    press('AAA')
    press('s')
    timer=m.state()[34]
    m.run(1250)
    press('A')
    assert m.state()[34]==timer
    frames=[]
    for tab in range(4):
        # Measure from key edge to stable visible output in the paper panel.
        def panel():
            data,w,h,pitch=m.frame
            assert (w,h)==(240,160)
            return data[pitch*85:pitch*137]
        before=panel()
        outputs=[]
        for i in range(10):
            m.run(1,'R' if i<2 else '')
            outputs.append(panel())
        assert outputs[-1]!=before and outputs[-1]==outputs[-2], (tab, [hash(x) for x in outputs],hash(before),m.state())
        frames.append(outputs.index(outputs[-1])+1)
    assert max(frames)<=8
    m.run(1250)
    assert m.state()[34]>=1280
    stamp()
    assert m.state()[16]==1
    press('SSA')
    assert m.state()[1]==180 and m.state()[3]==0
    print('20s fee and paused guide verified. Tab transitions (frames)',frames,flush=True)

if __name__=='__main__':
    try:
        case_matrix()
        queue_and_speed()
        career()
        training()
        emergency()
    except Exception:
        snap('error')
        raise
    finally:
        m.close()
