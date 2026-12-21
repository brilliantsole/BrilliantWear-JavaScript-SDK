{
 "patcher": {
  "fileversion": 1,
  "appversion": {
   "major": 8,
   "minor": 6,
   "revision": 0,
   "architecture": "x64",
   "modernui": 1
  },
  "classnamespace": "box",
  "rect": [
   60.0,
   80.0,
   1060.0,
   800.0
  ],
  "gridsize": [
   15.0,
   15.0
  ],
  "boxes": [
   {
    "box": {
     "maxclass": "comment",
     "id": "obj-1",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20,
      10,
      700,
      22.0
     ],
     "text": "Brilliant Wear over OSC. Start the server first: node server-examples/osc/server.js"
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "id": "obj-2",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20,
      32,
      800,
      22.0
     ],
     "text": "(it sends to port 5000 and receives on 5001 - see the addresses in server.js or on its page at http://localhost:8080)"
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "id": "obj-3",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20,
      70,
      200,
      22.0
     ],
     "text": "TO THE SERVER"
    }
   },
   {
    "box": {
     "maxclass": "newobj",
     "id": "obj-4",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20,
      420,
      150,
      22.0
     ],
     "text": "udpsend 127.0.0.1 5001"
    }
   },
   {
    "box": {
     "maxclass": "toggle",
     "id": "obj-5",
     "numinlets": 1,
     "numoutlets": 1,
     "patching_rect": [
      20,
      100,
      24,
      24.0
     ],
     "outlettype": [
      "int"
     ],
     "parameter_enable": 0
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "id": "obj-6",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      50,
      102,
      60,
      22.0
     ],
     "text": "scan"
    }
   },
   {
    "box": {
     "maxclass": "newobj",
     "id": "obj-7",
     "numinlets": 1,
     "numoutlets": 1,
     "patching_rect": [
      20,
      135,
      150,
      22.0
     ],
     "text": "prepend /brilliantwear/scan",
     "outlettype": [
      ""
     ]
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "id": "obj-8",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      220,
      75,
      300,
      22.0
     ],
     "text": "devices found (pick one to connect)"
    }
   },
   {
    "box": {
     "maxclass": "umenu",
     "id": "obj-9",
     "numinlets": 1,
     "numoutlets": 3,
     "patching_rect": [
      220,
      100,
      220,
      22.0
     ],
     "outlettype": [
      "int",
      "",
      ""
     ],
     "parameter_enable": 0
    }
   },
   {
    "box": {
     "maxclass": "newobj",
     "id": "obj-10",
     "numinlets": 1,
     "numoutlets": 1,
     "patching_rect": [
      220,
      135,
      180,
      22.0
     ],
     "text": "prepend /brilliantwear/connect",
     "outlettype": [
      ""
     ]
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "id": "obj-11",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20,
      185,
      200,
      22.0
     ],
     "text": "LED 0 brightness"
    }
   },
   {
    "box": {
     "maxclass": "slider",
     "id": "obj-12",
     "numinlets": 1,
     "numoutlets": 1,
     "patching_rect": [
      20,
      210,
      160,
      22.0
     ],
     "outlettype": [
      ""
     ],
     "size": 256.0,
     "orientation": 1,
     "parameter_enable": 0
    }
   },
   {
    "box": {
     "maxclass": "newobj",
     "id": "obj-13",
     "numinlets": 1,
     "numoutlets": 1,
     "patching_rect": [
      20,
      240,
      160,
      22.0
     ],
     "text": "prepend /brilliantwear/led 0",
     "outlettype": [
      ""
     ]
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "id": "obj-14",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      220,
      185,
      260,
      22.0
     ],
     "text": "vibrate (click)"
    }
   },
   {
    "box": {
     "maxclass": "message",
     "id": "obj-15",
     "numinlets": 2,
     "numoutlets": 1,
     "patching_rect": [
      220,
      210,
      200,
      22.0
     ],
     "text": "/brilliantwear/vibrate buzz100",
     "outlettype": [
      ""
     ]
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "id": "obj-16",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20,
      290,
      400,
      22.0
     ],
     "text": "sensors (ms between samples, 0: off)"
    }
   },
   {
    "box": {
     "maxclass": "message",
     "id": "obj-17",
     "numinlets": 2,
     "numoutlets": 1,
     "patching_rect": [
      20,
      315,
      380,
      22.0
     ],
     "text": "/brilliantwear/sensorConfiguration orientation 20 pressureTotal 20",
     "outlettype": [
      ""
     ]
    }
   },
   {
    "box": {
     "maxclass": "message",
     "id": "obj-18",
     "numinlets": 2,
     "numoutlets": 1,
     "patching_rect": [
      20,
      345,
      380,
      22.0
     ],
     "text": "/brilliantwear/sensorConfiguration orientation 0 pressureTotal 0",
     "outlettype": [
      ""
     ]
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "id": "obj-19",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20,
      480,
      200,
      22.0
     ],
     "text": "FROM THE SERVER"
    }
   },
   {
    "box": {
     "maxclass": "newobj",
     "id": "obj-20",
     "numinlets": 1,
     "numoutlets": 1,
     "patching_rect": [
      20,
      505,
      110,
      22.0
     ],
     "text": "udpreceive 5000",
     "outlettype": [
      ""
     ]
    }
   },
   {
    "box": {
     "maxclass": "newobj",
     "id": "obj-21",
     "numinlets": 2,
     "numoutlets": 7,
     "patching_rect": [
      20,
      540,
      1000,
      22.0
     ],
     "text": "route /brilliantwear/scanning /brilliantwear/discovered /brilliantwear/devices /brilliantwear/leftInsole/pressureTotal/normalized /brilliantwear/rightInsole/pressureTotal/normalized /brilliantwear/leftInsole/orientation/euler",
     "outlettype": [
      "",
      "",
      "",
      "",
      "",
      "",
      ""
     ]
    }
   },
   {
    "box": {
     "maxclass": "newobj",
     "id": "obj-22",
     "numinlets": 2,
     "numoutlets": 1,
     "patching_rect": [
      20,
      580,
      70,
      22.0
     ],
     "text": "prepend set",
     "outlettype": [
      ""
     ]
    }
   },
   {
    "box": {
     "maxclass": "newobj",
     "id": "obj-23",
     "numinlets": 2,
     "numoutlets": 2,
     "patching_rect": [
      100,
      580,
      40,
      22.0
     ],
     "text": "sel 1",
     "outlettype": [
      "bang",
      ""
     ]
    }
   },
   {
    "box": {
     "maxclass": "message",
     "id": "obj-24",
     "numinlets": 2,
     "numoutlets": 1,
     "patching_rect": [
      100,
      610,
      40,
      22.0
     ],
     "text": "clear",
     "outlettype": [
      ""
     ]
    }
   },
   {
    "box": {
     "maxclass": "newobj",
     "id": "obj-25",
     "numinlets": 1,
     "numoutlets": 3,
     "patching_rect": [
      180,
      580,
      80,
      22.0
     ],
     "text": "unpack s s s",
     "outlettype": [
      "",
      "",
      ""
     ]
    }
   },
   {
    "box": {
     "maxclass": "newobj",
     "id": "obj-26",
     "numinlets": 2,
     "numoutlets": 1,
     "patching_rect": [
      180,
      610,
      90,
      22.0
     ],
     "text": "prepend append",
     "outlettype": [
      ""
     ]
    }
   },
   {
    "box": {
     "maxclass": "newobj",
     "id": "obj-27",
     "numinlets": 2,
     "numoutlets": 1,
     "patching_rect": [
      300,
      580,
      70,
      22.0
     ],
     "text": "prepend set",
     "outlettype": [
      ""
     ]
    }
   },
   {
    "box": {
     "maxclass": "message",
     "id": "obj-28",
     "numinlets": 2,
     "numoutlets": 1,
     "patching_rect": [
      300,
      610,
      250,
      22.0
     ],
     "text": "",
     "outlettype": [
      ""
     ]
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "id": "obj-29",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      300,
      635,
      200,
      22.0
     ],
     "text": "connected devices"
    }
   },
   {
    "box": {
     "maxclass": "slider",
     "id": "obj-30",
     "numinlets": 1,
     "numoutlets": 1,
     "patching_rect": [
      20,
      680,
      160,
      22.0
     ],
     "outlettype": [
      ""
     ],
     "size": 1.0,
     "floatoutput": 1,
     "orientation": 1,
     "parameter_enable": 0
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "id": "obj-31",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20,
      705,
      160,
      22.0
     ],
     "text": "left pressure"
    }
   },
   {
    "box": {
     "maxclass": "slider",
     "id": "obj-32",
     "numinlets": 1,
     "numoutlets": 1,
     "patching_rect": [
      220,
      680,
      160,
      22.0
     ],
     "outlettype": [
      ""
     ],
     "size": 1.0,
     "floatoutput": 1,
     "orientation": 1,
     "parameter_enable": 0
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "id": "obj-33",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      220,
      705,
      160,
      22.0
     ],
     "text": "right pressure"
    }
   },
   {
    "box": {
     "maxclass": "newobj",
     "id": "obj-34",
     "numinlets": 1,
     "numoutlets": 3,
     "patching_rect": [
      420,
      680,
      100,
      22.0
     ],
     "text": "unpack f f f",
     "outlettype": [
      "float",
      "float",
      "float"
     ]
    }
   },
   {
    "box": {
     "maxclass": "flonum",
     "id": "obj-35",
     "numinlets": 1,
     "numoutlets": 2,
     "patching_rect": [
      420,
      710,
      55,
      22.0
     ],
     "outlettype": [
      "",
      "bang"
     ],
     "parameter_enable": 0
    }
   },
   {
    "box": {
     "maxclass": "flonum",
     "id": "obj-36",
     "numinlets": 1,
     "numoutlets": 2,
     "patching_rect": [
      480,
      710,
      55,
      22.0
     ],
     "outlettype": [
      "",
      "bang"
     ],
     "parameter_enable": 0
    }
   },
   {
    "box": {
     "maxclass": "flonum",
     "id": "obj-37",
     "numinlets": 1,
     "numoutlets": 2,
     "patching_rect": [
      540,
      710,
      55,
      22.0
     ],
     "outlettype": [
      "",
      "bang"
     ],
     "parameter_enable": 0
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "id": "obj-38",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      420,
      735,
      260,
      22.0
     ],
     "text": "left foot: heading pitch roll"
    }
   }
  ],
  "lines": [
   {
    "patchline": {
     "source": [
      "obj-5",
      0
     ],
     "destination": [
      "obj-7",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-7",
      0
     ],
     "destination": [
      "obj-4",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-9",
      1
     ],
     "destination": [
      "obj-10",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-10",
      0
     ],
     "destination": [
      "obj-4",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-12",
      0
     ],
     "destination": [
      "obj-13",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-13",
      0
     ],
     "destination": [
      "obj-4",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-15",
      0
     ],
     "destination": [
      "obj-4",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-17",
      0
     ],
     "destination": [
      "obj-4",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-18",
      0
     ],
     "destination": [
      "obj-4",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-20",
      0
     ],
     "destination": [
      "obj-21",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-21",
      0
     ],
     "destination": [
      "obj-22",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-22",
      0
     ],
     "destination": [
      "obj-5",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-21",
      0
     ],
     "destination": [
      "obj-23",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-23",
      0
     ],
     "destination": [
      "obj-24",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-24",
      0
     ],
     "destination": [
      "obj-9",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-21",
      1
     ],
     "destination": [
      "obj-25",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-25",
      1
     ],
     "destination": [
      "obj-26",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-26",
      0
     ],
     "destination": [
      "obj-9",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-21",
      2
     ],
     "destination": [
      "obj-27",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-27",
      0
     ],
     "destination": [
      "obj-28",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-21",
      3
     ],
     "destination": [
      "obj-30",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-21",
      4
     ],
     "destination": [
      "obj-32",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-21",
      5
     ],
     "destination": [
      "obj-34",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-34",
      0
     ],
     "destination": [
      "obj-35",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-34",
      1
     ],
     "destination": [
      "obj-36",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-34",
      2
     ],
     "destination": [
      "obj-37",
      0
     ]
    }
   }
  ]
 }
}
