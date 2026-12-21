'use strict';
// Release policy for the entitlement service. Never accept purchase state or
// the trial start time from the browser. Keep the public beta independent.
function cameraAccess({trialStartedAt, lifetimeVerified=false, now=Date.now()}={}) {
  const start=Number.isSafeInteger(trialStartedAt)&&trialStartedAt>0?trialStartedAt:null;
  const expiresAt=start===null?null:start+72*60*60*1000;
  const trial=start!==null && now>=start && now<expiresAt;
  const full=lifetimeVerified===true || trial;
  return {
    plan:lifetimeVerified===true?'lifetime':trial?'trial':'free',
    expiresAt:lifetimeVerified===true?null:expiresAt,
    gallery:true,export:true,analog:true,polaroid:full,vhs:full,
    films:full?'all':['normal']
  };
}
module.exports={cameraAccess};