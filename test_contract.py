"""Local harness. No network or transaction claims."""
import json
import sys
import unittest
from types import SimpleNamespace as NS, ModuleType

sdk = ModuleType("genlayer")
sdk.u32 = int
sdk.TreeMap = dict


class Return:
    def __init__(self, value):
        self.calldata = value


def consensus(propose, validate):
    value = propose()
    if not validate(Return(value)):
        raise ValueError("DISAGREE")
    return value


sdk.gl = gl = NS(Contract=object, public=NS(write=lambda f:f, view=lambda f:f),
                 message=NS(sender_address="owner"),
                 nondet=NS(web=NS()), vm=NS(UserError=ValueError, Return=Return,
                                             run_nondet_unsafe=consensus))
sys.modules["genlayer"] = sdk
import contract as c


class Studio(unittest.TestCase):
    def setUp(self):
        gl.message.sender_address="owner"
        self.s=c.TesseraTide()
        gl.nondet.exec_prompt=lambda _:"ALL MIX QUAD"
        self.key="owner/1"
        self.s.commission(1,"Test","Both axes with all colors over the entire board.")

    def test_orbits(self):
        for mode,size in [("TURN",2),("QUAD",4),("MIRROR",2)]:
            groups=set()
            for i in range(144):
                orbit=frozenset(c.orbit(i,mode))
                self.assertEqual(len(orbit),size)
                for member in orbit:
                    self.assertEqual(frozenset(c.orbit(member,mode)),orbit)
                groups.add(orbit)
            self.assertEqual(len(groups)*size,144)

    def test_atomic(self):
        self.s.inlay(self.key,0,"2:0")
        snapshot=self.s.inspect_record(self.key)
        for rev,marks in [(1,"0:3,9:0"),(1,"1:3,10:4"),(0,"1:3"),(1,""),(1,"144:0"),(1,"0:9")]:
            with self.assertRaises(ValueError):
                self.s.inlay(self.key,rev,marks)
            self.assertEqual(snapshot,self.s.inspect_record(self.key))

    def test_scope(self):
        wall=dict(rule="CORE SEA TURN",cells={})
        for marks in ["0:3","26:2"]:
            with self.assertRaises(ValueError):
                c.paint(wall,marks,"artist")
        self.assertEqual(set(c.paint(wall,"26:4","artist")),{"26","117"})

    def test_seal(self):
        self.s.inlay(self.key,0,"1:3,2:4")
        with self.assertRaisesRegex(ValueError,"NEED_PARTNER"):
            self.s.seal(self.key,1)
        gl.message.sender_address="other"
        self.s.inlay(self.key,1,"3:2")
        with self.assertRaisesRegex(ValueError,"HOST_ONLY"):
            self.s.seal(self.key,2)
        gl.message.sender_address="owner"
        self.s.seal(self.key,2)
        with self.assertRaisesRegex(ValueError,"SEALED"):
            self.s.inlay(self.key,2,"4:5")

    def test_consensus(self):
        for replies in [["HOLD","HOLD"],["CORE SUN TURN","CORE SEA TURN"],["???","???"]]:
            responses=iter(replies)
            gl.nondet.exec_prompt=lambda _:next(responses)
            with self.assertRaises(ValueError):
                self.s.commission(2,"New","An incomplete or contradictory instruction")
            self.assertFalse(self.s.inspect_record("owner/2"))
