import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {inviteLink,parseInvite} from "../src/invite.ts";
for(let n=0;n<128;n++){
  const host=randomBytes(32).toString("hex");
  const office=randomBytes(16).toString("hex");
  const code=randomBytes(16).toString("hex");
  const base="efir://"+host;
  const old=base+"/#"+office+"/"+code;
  const link=inviteLink("efir-host://"+host,office,code);
  assert.equal(link.length,101);
  assert.equal(old.length,138);
  assert.equal(link,"bipovo://join/#"+Buffer.from(host+office+code,"hex").toString("base64url"));
  assert.deepEqual(parseInvite(link),{base,office,code});
  assert.deepEqual(parseInvite(" "+old+"\n"),parseInvite(link));
  for(const bad of [link.slice(0,-1),link+"a",link+"=",link.slice(0,-1)+"!",link.slice(0,-1)+"B"])
    assert.equal(parseInvite(bad),undefined);
  assert.equal(inviteLink("https://example.org",office,code),"https://example.org/#"+office+"/"+code);
}
console.log("128 compact and legacy invitations OK");
