import { FormatTextInput } from "./format-text-input";
import { LeaderboardBase } from "./leaderboard-base";
import type { ILeaderboardProps } from "./leaderboard-base";
import type { HtmlPageBase } from "../html-page-base";

export class TournamentLeaderboard extends LeaderboardBase {
	componentId = 'tournament-leaderboard';

	formatsInput: FormatTextInput;

	constructor(htmlPage: HtmlPageBase, parentCommandPrefix: string, componentCommand: string, props: ILeaderboardProps) {
		super(htmlPage, parentCommandPrefix, componentCommand, Object.assign({}, props, {
			leaderboardType: 'tournamentLeaderboard',
			pointsName: 'point',
		}));

		if (Storage.hasAllTimeLeaderboard(htmlPage.room.id, this.leaderboardType)) {
			this.cycleOptions.splice(1, 0, Storage.annualCycle, Storage.allTimeCycle);
		}

		this.formatsInput = new FormatTextInput(htmlPage, this.commandPrefix, this.formatsInputCommand, {
			label: "Filter by format(s)",
			name: "Format",
			textArea: true,
			textAreaConfiguration: {rows: 3, cols: 60},
			onClear: () => this.clearFormats(),
			onSubmit: (output) => this.setFormats(output),
			readonly: this.props.readonly,
			reRender: () => this.props.reRender(),
		});

		this.components.push(this.formatsInput);
	}

	updateCachedLeaderboardEntries(): void {
		const sources = this.selectedFormatIds.length ? this.selectedFormatIds : undefined;
		if (this.selectedCycle === Storage.allTimeCycle) {
			this.cachedLeaderboardEntries = Storage.getAllTimePointsCache(this.htmlPage.room, this.leaderboardType, sources);
		} else if (this.selectedCycle === Storage.annualCycle) {
			this.cachedLeaderboardEntries = (sources ?
				Storage.getAnnualSourcePointsCache(this.htmlPage.room, this.leaderboardType, sources) :
				Storage.getAnnualPointsCache(this.htmlPage.room, this.leaderboardType)) || [];
		} else {
			super.updateCachedLeaderboardEntries();
		}
	}

	getFormatId(input: string): string {
		return Dex.getExistingFormat(input).id;
	}
}