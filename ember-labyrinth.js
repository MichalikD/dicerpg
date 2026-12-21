"use strict";

const EmberLabyrinth = {
  "version": 4,
  "type": "campaign",
  "name": "Das Glutlabyrinth",
  "rooms": [
    {
      "name": "Halle",
      "tiles": [
        "##################",
        "#mm.......m...#..#",
        "#m........m.#.#.##",
        "#...o...o.m.#...##",
        "#....~~~..m.#.####",
        "#....~~~....#....#",
        "#....~~~..m.#.####",
        "#...o...o.m.#...##",
        "#m........m.#.#.##",
        "#mm.......m...#..#",
        "##################"
      ],
      "start": {
        "x": 1,
        "y": 5
      },
      "objects": [
        {
          "x": 16,
          "y": 1,
          "type": "exit"
        },
        {
          "x": 16,
          "y": 9,
          "type": "exit"
        },
        {
          "x": 15,
          "y": 2,
          "type": "enemy",
          "kind": "mossling"
        },
        {
          "x": 15,
          "y": 8,
          "type": "enemy",
          "kind": "mossling"
        },
        {
          "x": 12,
          "y": 1,
          "type": "enemy",
          "kind": "mossling"
        },
        {
          "x": 12,
          "y": 9,
          "type": "enemy",
          "kind": "mossling"
        },
        {
          "x": 5,
          "y": 7,
          "type": "enemy",
          "kind": "mossling"
        },
        {
          "x": 16,
          "y": 5,
          "type": "chest",
          "loot": {
            "mode": "fixed",
            "kind": "item",
            "id": "potion"
          }
        }
      ]
    },
    {
      "name": "Weg",
      "tiles": [
        "##################",
        "#.........#o~~o#~#",
        "#########.#....#~#",
        "#~~######.#.##.#~#",
        "#~~#......#.##.#~#",
        "#~~#.######.##.#~#",
        "#~~#........#..#~#",
        "#~~###########.#~#",
        "#~~~~~~~~~~~~#.###",
        "#~~~~~~~~~~~~#...#",
        "##################"
      ],
      "start": {
        "x": 1,
        "y": 1
      },
      "objects": [
        {
          "x": 16,
          "y": 9,
          "type": "exit"
        },
        {
          "x": 7,
          "y": 6,
          "type": "enemy",
          "kind": "slateCreeper"
        },
        {
          "x": 15,
          "y": 9,
          "type": "enemy",
          "kind": "slateCreeper",
          "required": false
        },
        {
          "x": 13,
          "y": 6,
          "type": "chest",
          "loot": {
            "mode": "fixed",
            "kind": "item",
            "id": "bomb"
          }
        }
      ]
    },
    {
      "name": "Weg2",
      "tiles": [
        "##################",
        "##.........#######",
        "##.#######.#######",
        "#..###.....#######",
        "######.###########",
        "######.###########",
        "######.##.......##",
        "######.##.##.##.##",
        "######.##.#~.~#.##",
        "######....#o.o#.##",
        "##################"
      ],
      "start": {
        "x": 15,
        "y": 9
      },
      "objects": [
        {
          "x": 7,
          "y": 9,
          "type": "enemy",
          "kind": "cinderWalker",
          "required": false
        },
        {
          "x": 5,
          "y": 1,
          "type": "enemy",
          "kind": "cinderWalker",
          "required": false
        },
        {
          "x": 1,
          "y": 3,
          "type": "exit"
        },
        {
          "x": 12,
          "y": 9,
          "type": "chest",
          "loot": {
            "mode": "fixed",
            "kind": "item",
            "id": "potion"
          }
        }
      ]
    },
    {
      "name": "Arena",
      "tiles": [
        "##################",
        "#~......om.......#",
        "#........m...o~..#",
        "#m...~...........#",
        "#m.............om#",
        "#.....mm.~.......#",
        "#..o..mm........o#",
        "#...........~....#",
        "#...~..~..o..~...#",
        "#...m.........m..#",
        "##################"
      ],
      "start": {
        "x": 1,
        "y": 9
      },
      "objects": [
        {
          "x": 14,
          "y": 6,
          "type": "enemy",
          "kind": "stoneSentinel"
        },
        {
          "x": 4,
          "y": 2,
          "type": "enemy",
          "kind": "cinderWalker"
        },
        {
          "x": 11,
          "y": 9,
          "type": "enemy",
          "kind": "cinderWalker"
        },
        {
          "x": 16,
          "y": 5,
          "type": "exit"
        },
        {
          "x": 6,
          "y": 8,
          "type": "enemy",
          "kind": "slateCreeper"
        },
        {
          "x": 14,
          "y": 1,
          "type": "enemy",
          "kind": "slateCreeper"
        },
        {
          "x": 1,
          "y": 2,
          "type": "exit"
        }
      ]
    },
    {
      "name": "Geschenke",
      "tiles": [
        "#######",
        "##.o.##",
        "##...##",
        "#.....#",
        "#######"
      ],
      "start": {
        "x": 1,
        "y": 3
      },
      "objects": [
        {
          "x": 5,
          "y": 3,
          "type": "exit"
        },
        {
          "x": 2,
          "y": 1,
          "type": "chest",
          "loot": {
            "mode": "fixed",
            "kind": "item",
            "id": "potion"
          }
        },
        {
          "x": 4,
          "y": 1,
          "type": "chest",
          "loot": {
            "mode": "random",
            "pool": "mixed"
          }
        }
      ]
    },
    {
      "name": "Labyrinth",
      "tiles": [
        "#####################",
        "#...................#",
        "#.####m#.###.#.####.#",
        "#.#...~#.m...#.#.o#.#",
        "#...####.m.###....m.#",
        "#.#mm....#.#...####.#",
        "#.#...####.#.mm#.#..#",
        "#.#.###~~.....#..##.#",
        "#.#.m..~~####.#..##.#",
        "#...#.#m##....##....#",
        "#.#.#.#....o...####.#",
        "#.#.....#....#.#....#",
        "#.#m#####....#.m..#.#",
        "#...#...###..#.#..#.#",
        "#.#...#...##m#.##.#.#",
        "#.##mm###.........#.#",
        "#.#~~~~##.####.##.#.#",
        "#.m~~~~m#.#~~m.#....#",
        "#.###m.m..#..#.####.#",
        "#...................#",
        "#####################"
      ],
      "start": {
        "x": 1,
        "y": 1
      },
      "objects": [
        {
          "x": 12,
          "y": 13,
          "type": "exit"
        },
        {
          "x": 18,
          "y": 6,
          "type": "enemy",
          "kind": "mossling",
          "required": true
        },
        {
          "x": 11,
          "y": 12,
          "type": "enemy",
          "kind": "cinderWalker",
          "required": true
        },
        {
          "x": 5,
          "y": 13,
          "type": "enemy",
          "kind": "slateCreeper",
          "required": true
        },
        {
          "x": 3,
          "y": 17,
          "type": "chest",
          "loot": {
            "mode": "fixed",
            "kind": "item",
            "id": "salt"
          }
        },
        {
          "x": 16,
          "y": 13,
          "type": "chest",
          "loot": {
            "mode": "fixed",
            "kind": "item",
            "id": "bomb"
          }
        },
        {
          "x": 16,
          "y": 3,
          "type": "chest",
          "loot": {
            "mode": "fixed",
            "kind": "item",
            "id": "potion"
          }
        }
      ]
    },
    {
      "name": "Feuerarena",
      "tiles": [
        "###############",
        "#^^..~~~~~..^^#",
        "#o^.........^o#",
        "#.^^^.....^^^.#",
        "#..o^^^.^^^o..#",
        "#...^^o.o^^...#",
        "#o..^o...o^..o#",
        "#.............#",
        "#o..^o...o^..o#",
        "#...^^o.o^^...#",
        "#..o^^^.^^^o..#",
        "#.^^^.....^^^.#",
        "#o^.........^o#",
        "#^^..~~~~~..^^#",
        "###############"
      ],
      "start": {
        "x": 1,
        "y": 7
      },
      "objects": [
        {
          "x": 13,
          "y": 7,
          "type": "exit"
        },
        {
          "x": 7,
          "y": 4,
          "type": "enemy",
          "kind": "cinderWalker",
          "required": false
        },
        {
          "x": 7,
          "y": 10,
          "type": "enemy",
          "kind": "cinderWalker",
          "required": false
        },
        {
          "x": 7,
          "y": 7,
          "type": "enemy",
          "kind": "basaltBreaker",
          "required": false
        },
        {
          "x": 10,
          "y": 7,
          "type": "enemy",
          "kind": "stoneSentinel",
          "required": false
        },
        {
          "x": 7,
          "y": 1,
          "type": "chest",
          "loot": {
            "mode": "fixed",
            "kind": "item",
            "id": "salt"
          }
        },
        {
          "x": 7,
          "y": 13,
          "type": "chest",
          "loot": {
            "mode": "fixed",
            "kind": "item",
            "id": "bomb"
          }
        }
      ]
    }
  ],
  "links": [
    {
      "from": 3,
      "x": 16,
      "y": 5,
      "to": 5
    },
    {
      "from": 0,
      "x": 16,
      "y": 1,
      "to": 1
    },
    {
      "from": 0,
      "x": 16,
      "y": 9,
      "to": 2
    },
    {
      "from": 1,
      "x": 16,
      "y": 9,
      "to": 3
    },
    {
      "from": 2,
      "x": 1,
      "y": 3,
      "to": 3
    },
    {
      "from": 4,
      "x": 5,
      "y": 3,
      "to": 3,
      "shop": true,
      "upgrade": false
    },
    {
      "from": 3,
      "x": 1,
      "y": 2,
      "to": 4,
      "shop": true,
      "upgrade": false
    },
    {
      "from": 6,
      "x": 13,
      "y": 7,
      "to": "next",
      "shop": false,
      "upgrade": false
    }
  ]
};
