export const citadelArt = {
  "keep": {
    "src": "/art/supercell/map/town-hall.png",
    "width": 320,
    "height": 328,
    "bounds": [
      0,
      0,
      320,
      327
    ],
    "title": "Town Hall level 10"
  },
  "tower": {
    "src": "/art/supercell/map/wizard-tower.png",
    "width": 290,
    "height": 290,
    "bounds": [
      63,
      61,
      222,
      238
    ],
    "title": "Wizard Tower level 6"
  },
  "archive": {
    "src": "/art/supercell/map/clan-castle.png",
    "width": 290,
    "height": 290,
    "bounds": [
      57,
      55,
      233,
      239
    ],
    "title": "Clan Castle level 6"
  },
  "barracks": {
    "src": "/art/supercell/map/barracks.png",
    "width": 245,
    "height": 233,
    "bounds": [
      0,
      0,
      245,
      233
    ],
    "title": "Barracks level 6"
  },
  "vault": {
    "src": "/art/supercell/map/gold-storage.png",
    "width": 290,
    "height": 290,
    "bounds": [
      51,
      47,
      235,
      244
    ],
    "title": "Gold Storage level 12"
  },
  "training": {
    "src": "/art/supercell/map/laboratory.png",
    "width": 290,
    "height": 290,
    "bounds": [
      61,
      82,
      216,
      211
    ],
    "title": "Laboratory level 7"
  },
  "gate": {
    "src": "/art/supercell/map/x-bow.png",
    "width": 320,
    "height": 320,
    "bounds": [
      63,
      58,
      257,
      263
    ],
    "title": "X-Bow level 1"
  },
  "council": {
    "src": "/art/supercell/map/builder-hut.png",
    "width": 182,
    "height": 223,
    "bounds": [
      0,
      0,
      182,
      223
    ],
    "title": "Builder Hut Level 5"
  }
} as const;
export type CitadelArtId = keyof typeof citadelArt;
