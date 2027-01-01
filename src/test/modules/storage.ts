import type { ILeaderboard, ILeaderboardEntry } from "../../types/storage";
import { assert, assertStrictEqual, createTestRoom } from "../test-tools";

/* eslint-env mocha */

describe("Storage", () => {
	it('should handle renames properly', () => {
		const room = createTestRoom("mocha", "Mocha");
		const database = Storage.getDatabase(room);

		const newName = Rooms.renameRoom(room, "newname", "New Name");
		Storage.renameRoom(newName, "mocha");
		assertStrictEqual(Storage.getDatabase(newName), database);

		const caseChange = Rooms.renameRoom(room, "newname", "newname");
		Storage.renameRoom(caseChange, "newname");
		assertStrictEqual(Storage.getDatabase(caseChange), database);
	});

	it('should properly track all time points', async() => {
		for (const type of [Storage.tournamentLeaderboard, Storage.gameLeaderboard]) {
			const room = createTestRoom("mochaalltime", "Mocha All Time");
			const previousConfig = Config.allTimeLeaderboards;
			const entry = (name: string, annual: number, current: number): ILeaderboardEntry => ({
				annual, annualSources: annual ? {ou: annual} : {}, current, name, sources: current ? {uu: current} : {},
			});
			const leaderboard = (entries: Dict<ILeaderboardEntry>): ILeaderboard => ({entries, sources: ['ou', 'uu'], type});
			const getPoints = (id: string, sources?: string[]) => {
				const cached = Storage.getAllTimePointsCache(room, type, sources).find(x => x.id === id);
				return cached ? cached.points : 0;
			};

			try {
				Config.allTimeLeaderboards = [room.id];
				assert(Storage.hasAllTimeLeaderboard(room.id, type));
				assert(Storage.hasAllTimeLeaderboard(room.id, Storage.gameLeaderboard));
				assert(!Storage.hasAllTimeLeaderboard(room.id, Storage.unsortedLeaderboard));
				assert(!Storage.hasAllTimeLeaderboard("mocha", type));

				const database = Storage.getDatabase(room);
				database[type] = leaderboard({a: entry("A", 50, 5)});
				Storage.getArchiveDatabase(room).previousCycles = [
					// regular cycle that is already included in annual points
					{cycleStartDate: "1/1/2026", cycleEndDate: "1/16/2026", [type]: leaderboard({a: entry("A", 0, 50)})},
					// annual reset
					{cycleStartDate: "12/16/2025", cycleEndDate: "1/1/2026", [type]: leaderboard({
						a: entry("A", 100, 10), b: entry("B", 200, 0),
					})},
					// ended on a reset date but the points were carried over
					{cycleStartDate: "12/1/2024", cycleEndDate: "12/31/2024", [type]: leaderboard({a: entry("A", 40, 0)})},
				];

				// importing more than once should have no effect
				Storage.importPreviousYears(room.id);
				Storage.importPreviousYears(room.id);
				Storage.updateLeaderboardCaches(room.id, database);

				assertStrictEqual(getPoints("a"), 165);
				assertStrictEqual(getPoints("a", ["ou"]), 150);
				assertStrictEqual(getPoints("a", ["ou", "uu"]), 165);
				assertStrictEqual(getPoints("b"), 200);
				assertStrictEqual(Storage.getAnnualPoints(room, type, "a"), 55);

				Storage.addPoints(room, type, "A", 3, "uu");
				assertStrictEqual(getPoints("a"), 168);

				Storage.transferData(room.id, "B", "A");
				assertStrictEqual(getPoints("a"), 368);
				assertStrictEqual(getPoints("a", ["ou"]), 350);
				assertStrictEqual(getPoints("b"), 0);

				// starting a new annual leaderboard keeps current and all time points; clearing again should have no effect
				for (let i = 0; i < 2; i++) {
					assert(await Storage.clearAnnualPoints(room.id));
					assertStrictEqual(Storage.getPoints(room, type, "a"), 8);
					assertStrictEqual(Storage.getAnnualPoints(room, type, "a"), 8);
					assertStrictEqual(getPoints("a"), 368);
					assertStrictEqual(getPoints("a", ["ou"]), 350);
				}

				Config.allTimeLeaderboards = [];
				assert(!(await Storage.clearAnnualPoints(room.id)));
			} finally {
				Config.allTimeLeaderboards = previousConfig;
				Storage.removeDatabase(room.id);
				Rooms.remove(room);
			}
		}
	});
});