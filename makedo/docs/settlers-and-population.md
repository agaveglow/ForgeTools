# Settlers, population and captivity

## Purpose

MakeDo's settlements grow because people choose to rebuild their lives there. Population is not a number that the player purchases or automatically unlocks. Every arrival should have a reason, a history, useful knowledge and a place in the wider world.

The player is building a community, not collecting workers. A resident remains an individual with agency, relationships, needs, skills and the ability to disagree, leave or establish something of their own.

This system follows the game's definitive no-money economy. There are no wages, salaries, recruitment fees, prisoner prices or population costs expressed in currency. People exchange goods, practical help, services, favours, access and trust.

## 1. Where people come from

The region contains small, scattered pockets of people rather than a large population waiting in menus:

- isolated households in farms, cottages and old villages;
- mechanics, electricians and other specialists keeping old sites running;
- travelling traders, repairers, hauliers and scavengers;
- former residents returning as roads, power and water are restored;
- groups sheltering in military, industrial or underground sites;
- displaced people and captives held by hostile groups.

People are discovered through exploration, radio traffic, rumours, visible activity, tracks, smoke, lights and environmental clues. A location should tell a story before the player meets its residents.

## 2. Recovery before recruitment

A survivor or household may need practical help before joining any community. Examples:

1. Find the person or group and understand their situation.
2. Diagnose the problem: unsafe shelter, failed generator, contaminated water, injury, missing supplies or an impassable route.
3. Recover or repair what they need.
4. Establish a safe route and a reliable source of essentials.
5. Offer a realistic place in the settlement: suitable housing, access to services, useful work or a shared project.
6. Let them decide whether to move, remain independent, negotiate or return later.

Not every encounter should end in recruitment. Some people prefer to stay where they are, join another settlement, travel with the player temporarily or ask for help without becoming residents.

## 3. People bring more than labour

A recruitable person has a profile that affects what they can contribute and what they need:

- practical skills and experience;
- knowledge, techniques and design ideas;
- relationships and contacts in the region;
- preferences, interests and personal goals;
- health, confidence, trust and current circumstances;
- household ties and existing obligations.

A skilled electrician might help restore a substation, teach the player a diagnostic method, maintain settlement wiring or introduce another specialist. A farmer may know which local ground is viable, bring seed knowledge and help establish a food supply. A radio operator may restore contact with isolated groups.

Skills should create opportunities, not turn people into interchangeable production bonuses. Important knowledge may be taught, documented or shared over time, so a settlement is not permanently dependent on one NPC.

## 4. Joining a settlement

Joining is an ongoing relationship, not a one-click conversion. Before a person accepts, they should be able to understand:

- where they will live and who they will live with;
- what work or contribution is expected;
- what supplies and services are available;
- what freedoms, access and responsibilities they retain;
- who leads or represents the settlement;
- whether family members and dependants can come too.

Contributions are agreed in practical terms: maintaining a generator, growing food, repairing vehicles, teaching, caring for others, producing components or helping with public works. In return, residents receive housing, supplies, access to shared facilities, protection, services, relationships and reciprocal help. No cash wages or monetary accounts.

Residents can renegotiate, change roles, take time away, refuse unsafe work or leave. A settlement that relies on coercion or broken promises should experience lower trust, conflict, departures and a damaged reputation.

## 5. Households and population growth

People may arrive alone, as partners, families or existing groups. Household relationships matter:

- family members may refuse to separate;
- housing must have appropriate capacity and conditions;
- children and dependants create care and education needs;
- residents form friendships, partnerships, rivalries and support networks;
- a new arrival may attract relatives or former neighbours later.

Population growth should be paced by real capacity: shelter, food, clean water, sanitation, warmth, safety, healthcare and meaningful participation. Do not spawn residents merely because a settlement reaches an arbitrary level.

Residents should have visible daily lives. Nearby people use homes, workshops, farms and public spaces. Distant households can be simulated in aggregate, using the same underlying needs and schedules.

## 6. Captives, prisoners and hostile groups

Captivity is a separate encounter and social system, not the normal recruitment method.

A player may discover people held by a hostile faction. Possible responses include:

- rescue and escort them to safety;
- negotiate their release or an exchange of useful goods or services;
- arrange a prisoner exchange between groups;
- release them or help them return home;
- hold hostile combatants temporarily where the game rules and settlement facilities allow;
- pursue a longer, difficult reconciliation or defection story.

A captive's skills do not make them willing or trustworthy. Forcing someone to work or remain imprisoned must not instantly convert them into a loyal settler. Coercive treatment creates persistent consequences: escape attempts, resistance, sabotage, fear among residents, damaged relationships, retaliation and a reputation that affects future encounters.

Keep captivity non-graphic and focused on choices, escape, negotiation, safety and social consequences. Do not make torture or abuse a progression mechanic. The most reliable way to gain a capable resident is to earn their trust and give them a reason to stay.

## 7. Trust, loyalty and reputation

Do not reduce relationships to one generic loyalty bar. Track understandable factors such as:

- personal trust in the player and settlement leaders;
- whether agreements and favours are honoured;
- safety and quality of living conditions;
- freedom, fair treatment and ability to refuse;
- relationships with other residents;
- shared history and contribution to the community.

These factors influence whether someone accepts an invitation, shares knowledge, takes responsibility, warns the player, leaves or supports a community decision. Status and reputation are social consequences, never spendable currency.

## 8. Settlement roles and services

Residents can take on roles where the settlement has the facilities and supplies to support them:

- food production and animal care;
- building, maintenance and salvage;
- mechanical, electrical and technical repair;
- manufacturing and workshop operation;
- transport, logistics and radio communication;
- healthcare, education and care;
- trade, hospitality and community coordination.

A role is not just a label. It links a person’s skills to a place, tools, inputs, schedule and output. If the generator fails, the electrician may diagnose it but still need parts and a working workshop. If the road is blocked, a haulier cannot deliver supplies.

## 9. Emergent stories

Use combinations of needs, skills, relationships and world events to create situations:

- a mechanic refuses to move until an elderly neighbour can travel too;
- a rescued radio operator knows of a group beyond a damaged bridge;
- two specialists disagree about how to restore an old power station;
- a household leaves after repeated water failures, prompting the community to investigate;
- a former captive returns later as an independent trader, whether or not the player helped them;
- a resident starts a workshop and attracts other specialists.

Avoid turning every person into a quest dispenser. Their plans should continue when the player is elsewhere, within the limits of the settlement simulation.

## 10. Data and implementation shape

Keep the first implementation small and data-driven. A resident record will eventually need stable identity, origin, household/group, skills, needs, relationships, current location, schedule, role, status and history. Use explicit states rather than a single recruited boolean.

Suggested lifecycle states:

- unknown;
- discovered;
- in need of assistance;
- recovering;
- independent;
- considering settlement;
- resident;
- travelling or temporarily away;
- departed;
- captive;
- rescued;
- released.

State transitions must be caused by validated simulation actions. The client may request an invitation, rescue, release or role change; the authoritative simulation decides whether it is valid and updates the world.

Persist resident and household records in the shared world save. Keep personal relationship and progression data where appropriate in player profiles. Use stable IDs, versioned saves and deterministic updates. Nearby residents can receive detailed simulation; distant residents and households use periodic abstract updates.

## 11. First playable slice

Do not implement a full population simulator at once. Build one complete, testable story:

1. Place one discoverable survivor at a small abandoned site beyond the junkland.
2. Give them a clear problem tied to an existing system, such as a failed generator or blocked route.
3. Let the player inspect the situation and gather the required parts.
4. Repair the problem and restore a basic service.
5. Offer the survivor a place in the settlement.
6. Show the terms of joining and let the NPC accept, refuse or ask for a further condition.
7. If they join, assign a simple role and a suitable home or work location.
8. Save and reload their state without duplicating or losing them.

Acceptance: the player can discover, help and invite one resident; the resident's decision and state persist; their role has a visible, useful effect; and no currency is introduced.

Only after this works should the game add households, group recruitment, specialist teaching, faction captivity and larger population simulation.

## Design rule

**A settlement grows by becoming somewhere people want and are able to live.** People are not resources to harvest. Their skills matter, but so do their choices, relationships, safety and independence.
