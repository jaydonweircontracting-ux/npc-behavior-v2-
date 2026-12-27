# Songs of Syx study (public sources, own implementation)
Scale: tens of thousands individually simulated citizens, cheap per agent.
Citizens: needs/happiness/loyalty separate; expectations ratchet with
population and past luxury; immigration gated by happiness+housing+food;
species (human/cretonian/dondorian/tilapi/garthimi/amevia) preferences,
aptitudes, opinions; jobs/hauling by idle citizens; housing quality,
nuisance; food variety; health/hygiene; law/guards/crime; religion;
entertainment services.
City: room-based building (draw room, furnish, capacity from area/furniture),
116 buildings, 42 resources, 93 recipes, chains grain->bread/ale,
wood->planks->furniture, ore+coal->metal->tools/weapons, cotton->cloth,
clay->pottery, sand->glass, hides->leather. Farming fertility/seasons.
Logistics: physical hauling, warehouses/markets, roads matter.
World: region graph, factions, diplomacy, trade caravans, vassals/taxes,
armies/sieges/tactical battles, morale/equipment/training.
Tech: knowledge from labs/universities, incremental tree.
UI: overlays (fertility/service/law/nuisance), factor breakdowns.
Visuals: top-down pixel art, roofs fade on zoom, tiny citizens resolving
on zoom, seasonal tint, worn roads.
Replication order: tile/rooms/roads -> NPC engine+hauling -> food/housing/
services/happiness/immigration -> industry/markets -> species/religion/law
-> tech -> world graph -> battles.
