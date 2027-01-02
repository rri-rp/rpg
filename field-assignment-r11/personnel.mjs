import {held2Actions} from './held-2.mjs';
import {held1Actions} from './held-1.mjs';
import {held14Actions} from './held-14.mjs';
import {held15Actions} from './held-15.mjs';
// Public engineering fixture: actual private roster overlay is not tracked here.
import {held5Actions} from './held-5.mjs';
import {held6Actions} from './held-6.mjs';
import {held10Actions} from './held-10.mjs';
const baselinePersonnel=[
  {
    "id": "kika",
    "name": "Kika",
    "faction": "Outliers",
    "role": "Support",
    "identity": "kika",
    "playable": true,
    "workingKitApproved": true,
    "abilities": [
      {
        "name": "Impulse",
        "cost": 0
      },
      {
        "name": "Bias",
        "cost": 2
      },
      {
        "name": "Inertia",
        "cost": 3
      },
      {
        "name": "Borrowed Motion",
        "cost": 4
      },
      {
        "name": "Current",
        "cost": 5
      },
      {
        "name": "Open Flow",
        "cost": 8
      }
    ]
  },
  {
    "id": "rig",
    "name": "Rig",
    "faction": "Outliers",
    "role": "Damage",
    "identity": "rig",
    "playable": true,
    "workingKitApproved": true,
    "abilities": [
      {
        "name": "Pulse Cannon",
        "cost": 0
      },
      {
        "name": "Breach Cannon",
        "cost": 4
      },
      {
        "name": "Boost Step",
        "cost": 2
      },
      {
        "name": "Plate Guard",
        "cost": 3
      },
      {
        "name": "Arc Cutter",
        "cost": 3
      },
      {
        "name": "Full Circuit",
        "cost": 8
      }
    ]
  },
  {
    "id": "protocol",
    "name": "Protocol Support",
    "faction": "Outliers",
    "role": "Support",
    "identity": "protocol",
    "playable": true,
    "workingKitApproved": true,
    "abilities": [
      {
        "name": "Utility Pulse",
        "cost": 0
      },
      {
        "name": "Disruptor Drone",
        "cost": 3
      },
      {
        "name": "Patch Drone",
        "cost": 3
      },
      {
        "name": "Guard Drone",
        "cost": 4
      },
      {
        "name": "Field Service",
        "cost": 2
      },
      {
        "name": "Emergency Override",
        "cost": 8
      }
    ]
  },
  {
    "id": "rook",
    "name": "Rook",
    "faction": "Outliers",
    "role": "Support",
    "identity": "rook",
    "playable": true,
    "workingKitApproved": true,
    "abilities": [
      {
        "name": "Spatial Bolt",
        "cost": 0
      },
      {
        "name": "Reserve",
        "cost": 3
      },
      {
        "name": "Castle",
        "cost": 3
      },
      {
        "name": "Triage",
        "cost": 4
      },
      {
        "name": "Stabilize",
        "cost": 5
      },
      {
        "name": "Checkmate",
        "cost": 10
      }
    ]
  },
  {
    "id": "bastion",
    "name": "Bastion",
    "faction": "Outliers",
    "role": "Tank",
    "identity": "bastion",
    "playable": true,
    "workingKitApproved": true,
    "abilities": [
      {
        "name": "Shield Ram",
        "cost": 0
      },
      {
        "name": "Lend",
        "cost": 2
      },
      {
        "name": "Interpose",
        "cost": 3
      },
      {
        "name": "Screen",
        "cost": 4
      },
      {
        "name": "Reconstruct",
        "cost": 4
      },
      {
        "name": "Full Coverage",
        "cost": 10
      }
    ]
  },
  {
    "id": "tensile",
    "name": "Tensile",
    "faction": "Outliers",
    "role": "Tank",
    "identity": "tensile",
    "playable": true,
    "workingKitApproved": true,
    "abilities": [
      {
        "name": "Elastic Chain",
        "cost": 0
      },
      {
        "name": "Harden",
        "cost": 2
      },
      {
        "name": "Smash",
        "cost": 4
      },
      {
        "name": "Bulwark",
        "cost": 4
      },
      {
        "name": "Rebound",
        "cost": 3
      },
      {
        "name": "Full Tension",
        "cost": 10
      }
    ]
  },
  {
    "id": "grit",
    "name": "Grit",
    "faction": "FMS",
    "role": "Tank",
    "identity": "grit",
    "playable": true,
    "workingKitApproved": true,
    "abilities": [
      {
        "name": "Combination / Uppercut",
        "cost": 0
      },
      {
        "name": "Square Up",
        "cost": 2
      },
      {
        "name": "Clinch",
        "cost": 3
      },
      {
        "name": "Pursuit",
        "cost": 3
      },
      {
        "name": "Overthrow",
        "cost": 4
      },
      {
        "name": "Redline",
        "cost": 8
      }
    ]
  },
  {
    "id": "held-1",
    "name": "Held personnel 01",
    "faction": "Unassigned",
    "role": "Review pending",
    "identity": "protocol",
    "playable": false,
    "workingKitApproved": false,
    "note": "Private roster data is supplied in the authorized review overlay."
  },
  {
    "id": "held-2",
    "name": "Held personnel 02",
    "faction": "Unassigned",
    "role": "Review pending",
    "identity": "held-2",
    "playable": false,
    "workingKitApproved": false,
    "note": "Private roster data is supplied in the authorized review overlay."
  },
  {
    "id": "held-3",
    "name": "Held personnel 03",
    "faction": "Unassigned",
    "role": "Review pending",
    "identity": "held-3",
    "playable": false,
    "workingKitApproved": false,
    "note": "Private roster data is supplied in the authorized review overlay."
  },
  {
    "id": "held-4",
    "name": "Held personnel 04",
    "faction": "Unassigned",
    "role": "Review pending",
    "identity": "held-4",
    "playable": false,
    "workingKitApproved": false,
    "note": "Private roster data is supplied in the authorized review overlay."
  },
  {
    "id": "held-5",
    "name": "Held personnel 05",
    "faction": "Unassigned",
    "role": "Review pending",
    "identity": "held-5",
    "playable": false,
    "workingKitApproved": false,
    "note": "Private roster data is supplied in the authorized review overlay."
  },
  {
    "id": "held-6",
    "name": "Held personnel 06",
    "faction": "Unassigned",
    "role": "Review pending",
    "identity": "held-6",
    "playable": false,
    "workingKitApproved": false,
    "note": "Private roster data is supplied in the authorized review overlay."
  },
  {
    "id": "held-7",
    "name": "Held personnel 07",
    "faction": "Unassigned",
    "role": "Review pending",
    "identity": "held-7",
    "playable": false,
    "workingKitApproved": false,
    "note": "Private roster data is supplied in the authorized review overlay."
  },
  {
    "id": "held-8",
    "name": "Held personnel 08",
    "faction": "Unassigned",
    "role": "Review pending",
    "identity": "held-8",
    "playable": false,
    "workingKitApproved": false,
    "note": "Private roster data is supplied in the authorized review overlay."
  },
  {
    "id": "held-9",
    "name": "Held personnel 09",
    "faction": "Unassigned",
    "role": "Review pending",
    "identity": "held-9",
    "playable": false,
    "workingKitApproved": false,
    "note": "Private roster data is supplied in the authorized review overlay."
  },
  {
    "id": "held-10",
    "name": "Held personnel 10",
    "faction": "Unassigned",
    "role": "Review pending",
    "identity": "held-10",
    "playable": false,
    "workingKitApproved": false,
    "note": "Private roster data is supplied in the authorized review overlay."
  },
  {
    "id": "held-11",
    "name": "Held personnel 11",
    "faction": "Unassigned",
    "role": "Review pending",
    "identity": "held-11",
    "playable": false,
    "workingKitApproved": false,
    "note": "Private roster data is supplied in the authorized review overlay."
  },
  {
    "id": "held-12",
    "name": "Held personnel 12",
    "faction": "Unassigned",
    "role": "Review pending",
    "identity": "held-12",
    "playable": false,
    "workingKitApproved": false,
    "note": "Private roster data is supplied in the authorized review overlay."
  },
  {
    "id": "held-13",
    "name": "Held personnel 13",
    "faction": "Unassigned",
    "role": "Review pending",
    "identity": "held-13",
    "playable": false,
    "workingKitApproved": false,
    "note": "Private roster data is supplied in the authorized review overlay."
  },
  {
    "id": "held-14",
    "name": "Held personnel 14",
    "faction": "Unassigned",
    "role": "Review pending",
    "identity": "held-14",
    "playable": false,
    "workingKitApproved": false,
    "note": "Private roster data is supplied in the authorized review overlay."
  },
  {
    "id": "held-15",
    "name": "Held personnel 15",
    "faction": "Unassigned",
    "role": "Review pending",
    "identity": "held-15",
    "playable": false,
    "workingKitApproved": false,
    "note": "Private roster data is supplied in the authorized review overlay."
  },
  {
    "id": "held-16",
    "name": "Held personnel 16",
    "faction": "Unassigned",
    "role": "Review pending",
    "identity": "held-16",
    "playable": false,
    "workingKitApproved": false,
    "note": "Private roster data is supplied in the authorized review overlay."
  }
];

// Tier is a roster-wide review setting; role and approval remain separate.
// The opt-in lab-tested mechanics are now selectable only in the review game.
const staged=Object.freeze({
 'held-1':{name:'Trial 01',role:'Damage',actions:held1Actions,issue:26},
 'held-2':{name:'Trial 02',role:'Tank',actions:held2Actions,issue:27},
 'held-5':{name:'Trial 05',role:'Damage',actions:held5Actions,issue:22},
 'held-6':{name:'Trial 06',role:'Support',actions:held6Actions,issue:25},
 'held-10':{name:'Trial 10',role:'Support',actions:held10Actions,issue:21},
 'held-15':{name:'Trial 15',role:'Damage',actions:held15Actions,issue:23},
 'held-14':{name:'Trial 14',role:'Damage',actions:held14Actions,issue:24}
});
export const STAGED_REVIEW_IDS=Object.freeze(Object.keys(staged));
// Optional authorized private mapping is an in-memory override. Public files
// carry no private identities or data; no URL, storage or identity access.
const privateDisplay=(id,neutral)=>{
 const label=globalThis.OUTLIERS_PRIVATE_REVIEW_NAMES?.[id];
 return typeof label==='string'&&label.trim()&&label.length<=50?label.trim():neutral;
};
export const personnel=baselinePersonnel.map(p=>{
 const kit=staged[p.id];
 return {...p,tier:'Standard',reviewPlayable:p.playable||!!kit,
  readiness:p.playable?'working':kit?'staged':'held',
  ...(kit?{name:privateDisplay(p.id,kit.name),role:kit.role,
    abilities:kit.actions.map(({name,cost})=>({name,cost})),reviewIssue:kit.issue,
    note:'Mechanics-tested development candidate. Artwork and independent review pending.'}:{})};
});
