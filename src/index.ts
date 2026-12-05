import * as a1lib from "@alt1/base";
import "./css/nis.css";
import "./css/styles.css";
import * as $ from "./js/jquery.js";
import * as main from "./scripts/script.ts";
import * as ImageReader from "./scripts/image-reader.js";
import { v4 as uuid } from 'uuid';
import { buffRegistry } from './scripts/buff-registry.js';
import { enforceExclusiveBuffs } from './scripts/exclusive-buffs';
import { importPresets } from './scripts/preset-import';
import { initBuffExtractor } from './scripts/extract-buffs';
import { initFontBuilder } from './scripts/font-builder';
import { getCustomSound, getAlertSoundSource, saveCustomSound, resetCustomSound, validateSound } from './scripts/alert-sound';

// Tell webpack to add index.html and appconfig.json to output
require("!file-loader?name=[name].[ext]!./index.html");
require("!file-loader?name=[name].[ext]!./appconfig.json");

let defaultSettings = [
	{ name: "buffOnOffSwitch", value: "true" },
	{ name: "skillingOnOffSwitch", value: "false" },
	{ name: "nexusOnOffSwitch", value: "false" },
	{ name: "mouseTooltip", value: "true" },
	{ name: "buffColor", value: "true" },
	{ name: "soundsOn", value: "false" },
	{ name: "debugMode", value: "false" },
	{ name: "skillingTab", value: "true" },
	{ name: "nexusTab", value: "false" },
	{ name: "presetsTab", value: "true" },
	{ name: "compareTab", value: "false" },
	{ name: "fontTab", value: "false" },
	{ name: "extractTab", value: "false" },
	{ name: "soundVolumeSlider", value: "0.2" },
	{ name: "lowHealthSlider", value: "5000" },
	{ name: "lowPrayerSlider", value: "200" },
	{ name: "lowFamiliarSlider", value: "10000" },
	{ name: "refreshRateSlider", value: "1000" },
	{ name: "timeBufferSlider", value: "15" },
	{ name: "excaliburSlider", value: "8000" },
	{ name: "ritualShardSlider", value: "650" },
	{ name: "interfaceScalingDropdown", value: "100" },

	{ name: "lowHealthBar", value: "false" },
	{ name: "lowPrayerBar", value: "false" },
	{ name: "lowFamiliarBar", value: "false" },
	...buffRegistry.map((b: any) => ({ name: b.name, value: "false" })),
	{ name: "savedPresets", value: "[]" },
]

let presetId = uuid();
let savedPresets: any[] = [];
const buffPresets = document.getElementById('buffPresets');
const skillingPresets = document.getElementById('skillingPresets');

function syncDropdowns(source: any, target: any) {
  target.value = source.value; // Update target value
}

function renderSkillingTab() {
	const skillingBuffs = buffRegistry.filter((b: any) => b.skilling);
	let rows = '';
	for (let i = 0; i < skillingBuffs.length; i += 2) {
		const left = skillingBuffs[i];
		const right = skillingBuffs[i + 1];
		const cell = (buff: any) => buff ? `<td>
					<div class="list-group">
					<label class="list-group-item table-item form-check form-switch form-check-label" for="${buff.name}">
						<input class="form-check-input" type="checkbox" id="${buff.name}" role="switch">
						${buff.friendlyName}
					</label>
					</div>
				</td>` : '<td></td>';
		rows += `<tr>${cell(left)}${cell(right)}</tr>`;
	}
	$('#skilling-buff-rows').html(rows);
}

function renderBuffPresets() {
	for (const [sourceId, targetId] of [
		['buffs-content', 'combat-preset-rows'],
		['skilling-content', 'skilling-preset-rows'],
	]) {
		const target = document.getElementById(targetId);
		if (!target) continue;
		target.innerHTML = '';
		for (const row of Array.from(document.querySelectorAll('#' + sourceId + ' tr'))) {
			if (!row.querySelector('label.table-item')) continue;
			const clone = row.cloneNode(true) as HTMLElement;
			for (const input of Array.from(clone.querySelectorAll('input'))) {
				input.id += 'Preset';
				input.classList.add('presetOption');
				input.checked = false;
			}
			for (const label of Array.from(clone.querySelectorAll('label[for]'))) {
				label.setAttribute('for', label.getAttribute('for') + 'Preset');
			}
			target.appendChild(clone);
		}
	}
}

window.onload = async function start() {
	// Add defaults if missing
	for (let d = 0; d < defaultSettings.length; d++) {
		let foundSetting = localStorage[defaultSettings[d].name];
		
		if (!foundSetting) {
			localStorage.setItem(defaultSettings[d].name, defaultSettings[d].value);
		};
	};
	
	renderSkillingTab();
	renderBuffPresets();
	initBuffExtractor();
	initFontBuilder();

	// Load localStorage into elements
	await loadLocalStorageItems();

	if (window.alt1) {
		main.start();
	};

	loadPresetDropdown(true);
	updateScrollHeight();

	console.log("Ready to save your ass.");

}

function updateScrollHeight() {
    const offsetTop = $(".settings-scroll").offset().top; // distance from top of window
    const windowHeight = $(window).height();             // viewport height

    const newHeight = windowHeight - offsetTop;
    $(".settings-scroll").css("max-height", newHeight + "px");
    const extract = document.getElementById('extract-content');
    if (extract && extract.getClientRects().length) {
        extract.style.maxHeight = Math.max(0, window.innerHeight - extract.getBoundingClientRect().top - 4) + 'px';
    }
    const font = document.getElementById('font-content');
    if (font && font.getClientRects().length) font.style.maxHeight = Math.max(0, window.innerHeight - font.getBoundingClientRect().top - 4) + 'px';
}

// Run on resize
$(window).on("resize", updateScrollHeight);

let loadLocalStorageItems = async () => {
	enforceExclusiveBuffs();
	for (let i = 0, len = localStorage.length; i < len; i++) {
		const key = localStorage.key(i);
		if (!key) continue;
		const value = localStorage[key];

		if (key.includes("Slider")) {
			$("input#" + key).val(value);
			$("output#" + key + "Output").val(value);
		} else if (key.includes("Dropdown")) {
			$("#" + key).val(value);
		} else if (value == "true" || value == "false") {
			const checked = value === "true";
			const $checkbox = $("input#" + key);

			$checkbox.prop("checked", checked);

			if (key.includes("Tab")) {
				const tabId = key.replace("Tab", "-tab");
				$("#" + tabId).toggle(checked);
			}
	  	} 
	};

	syncSettingValues();
	await main.updateSelections();
}

// Listen for pasted (ctrl-v) images, usually used in the browser version of an app
a1lib.PasteInput.listen(img => {
	main.test(img);
}, (err, errid) => {

});

if (window.alt1) {
	alt1.identifyAppUrl("./appconfig.json");
}

let loadPresetDropdown = (firstLoad = false) => {
	newPreset();
	loadPresetJson(firstLoad);

	loadDropdown("presets");
	loadDropdown("buffPresets");
	loadDropdown("skillingPresets");
}

let loadDropdown = (dropdownName: string) => {
	let orderedPresets = savedPresets.sort((a, b) => a.presetName.localeCompare(b.presetName));

	$("#" + dropdownName).empty();

	if (dropdownName == "presets") {
		$("#" + dropdownName).append($("<option>", {
			value: "new",
			text: "---Create New---"
		}))
	} else {
		$("#" + dropdownName).append($("<option>", {
			value: "",
			text: "---Select Preset---"
		}))
	}

	for (let p = 0; p < orderedPresets.length; p++) {
		$("#" + dropdownName).append($("<option>", {
			value: orderedPresets[p].id,
			text: orderedPresets[p].presetName
		}))
	}
}

let loadPresetJson = (firstLoad: boolean) => {
	savedPresets = JSON.parse(localStorage.getItem("savedPresets") ?? "[]");

	if (firstLoad) {
		let options = $(".presetOption");

		for (let s = 0; s < savedPresets.length; s++) {
			for (let o = 0; o < options.length; o++) {
				let foundOption = savedPresets[s].options.find((s: any) => s.name == options[o].id)

				if (!foundOption) {
					savedPresets[s].options.push({
						name: options[o].id,
						setting: false
					})
				}
			}
		}
	}
}

// Change handler for all synced switches
$(document).on("change", ".sync-switch", function() {
    const setting = $(this).data("setting"); // e.g., "onOffSwitch"
    const checked = this.checked;

    // Update all checkboxes with the same data-setting
    $(`.sync-switch[data-setting="${setting}"]`).each(function() {
        $(this).prop("checked", checked);               // visually update checkbox
        localStorage.setItem($(this).attr("id"), checked); // update localStorage per checkbox ID
    });
});

let newPreset = () => {
	presetId = uuid();
	$("#duplicatePreset").prop("disabled", true);
	$("#exportPreset").prop("disabled", true);
	$("#presetName")[0].value = "";

	let options = $(".presetOption");
	for (let o = 0; o < options.length; o++) {
		options[o].checked = false;
	}
}

$("#presets").change(function() {
	if (this.value == "new") {
		newPreset();
	} else {
		presetId = this.value;
		let foundPreset = savedPresets.find(p => p.id == presetId);
		$("#duplicatePreset").prop("disabled", !foundPreset);
		$("#exportPreset").prop("disabled", !foundPreset);
		
		if (foundPreset) {
			$("#presetName")[0].value = foundPreset.presetName;

			for (let o = 0; o < foundPreset.options.length; o++) {
				if ($("#" + foundPreset.options[o].name)[0] != undefined) {
					$("#" + foundPreset.options[o].name)[0].checked = foundPreset.options[o].setting;
				}
			}
		}
	}
});

$("#duplicatePreset").click(function() {
	const original = savedPresets.find(p => p.id == presetId);
	if (!original) return;
	const baseName = ($("#presetName")[0].value.trim() || original.presetName) + " (copy)";
	let copyName = baseName;
	let number = 2;
	while (savedPresets.some(p => p.presetName === copyName)) {
		copyName = baseName + " " + number++;
	}
	presetId = uuid();
	$("#presets").val("new");
	$("#exportPreset").prop("disabled", true);
	$("#duplicatePreset").prop("disabled", true);
	const nameInput = $("#presetName")[0] as HTMLInputElement;
	nameInput.value = copyName;
	enforceExclusiveBuffs(true);
	nameInput.focus();
	nameInput.select();
});

$("#buffPresets").change(function() {selectPreset(this)});
$("#presets").change(function() { enforceExclusiveBuffs(true); });
$("#skillingPresets").change(function() {selectPreset(this)});

let selectPreset = (selection: any) => {
	let foundPreset = savedPresets.find(p => p.id == selection.value);
	console.log(foundPreset);
	if (foundPreset) {
		for (let o = 0; o < foundPreset.options.length; o++) {
			let settingName = foundPreset.options[o].name.replace("Preset", "");

			localStorage.setItem(settingName, foundPreset.options[o].setting);
		}

		loadLocalStorageItems();
	}
}

$("#savePreset").click(function() {
	enforceExclusiveBuffs(true);
	let foundPreset = savedPresets.find(p => p.id == presetId);
	let options = $(".presetOption");
		
	if (foundPreset) {
		foundPreset.presetName = $("#presetName")[0].value;

		for (let o = 0; o < options.length; o++) {
			let foundOption = foundPreset.options.find((s: any) => s.name == options[o].id)

			if (foundOption) {
				foundOption.setting = options[o].checked;
			} else {
				foundPreset.options.push({
					name: options[o].id,
					setting: options[o].checked
				})
			}
		}
	} else {
		let presetName = $("#presetName")[0].value;

		let preset = {
			id: presetId,
			presetName: presetName,
			options: [] as any[]
		};

		for (let o = 0; o < options.length; o++) {
			preset.options.push({
				name: options[o].id,
				setting: options[o].checked
			})
		}

		savedPresets.push(preset);
	}

	localStorage.setItem("savedPresets", JSON.stringify(savedPresets));
	loadPresetDropdown();

	return false;
});

$("#deletePreset").click(function() {
	let foundPreset = savedPresets.find(p => p.id == presetId);
		
	if (foundPreset) {
		savedPresets = savedPresets.filter(function(el) { return el.id != foundPreset.id; });
		localStorage.setItem("savedPresets", JSON.stringify(savedPresets));
		loadPresetDropdown();
	}

	return false;
});

$(".contenttab").on("click", function () {
  // Active tab styling
  $(".contenttab").removeClass("activetab");
  $(this).addClass("activetab");

  // Hide all tab content
  $(".tabcontent").hide();

  // Show the matching content
  const contentId = this.id.replace("-tab", "-content");
  $("#" + contentId).show();

  updateScrollHeight();
});

// Store Checkbox values in localStorage
$(document).on("change", "input:checkbox", async function() {
	let checkboxId = $(this).attr("id");
	
	if (!checkboxId.includes("Preset")) {
		if ($(this).is(":checked")) {
			localStorage.setItem(checkboxId, "true");
		} else {
			localStorage.setItem(checkboxId, "false");
		}
	
		enforceExclusiveBuffs(false, checkboxId);
		await main.updateSelections();
	} else {
		enforceExclusiveBuffs(true, checkboxId.replace(/Preset$/, ""));
	}

	if (checkboxId.includes("Tab")) {
		const tabId = checkboxId.replace("Tab", "-tab");

        if ($(this).is(":checked")) {
            $("#" + tabId).show();
        } else {
            $("#" + tabId).hide();
        }
	}
});

// Store Range values in localStorage
let soundPreview: HTMLAudioElement | null = null;
const soundStatus = document.getElementById('alertSoundStatus')!;
const soundFileInput = document.getElementById('customAlertSoundFile') as HTMLInputElement;
const soundUploadButton = document.getElementById('uploadAlertSound') as HTMLButtonElement;
const soundResetButton = document.getElementById('resetAlertSound') as HTMLButtonElement;
function updateSoundControls() {
	const sound = getCustomSound();
	const name = document.getElementById('alertSoundName')!;
	name.textContent = sound?.name || 'Default sound';
	name.title = name.textContent;
	soundResetButton.disabled = !sound;
}
updateSoundControls();
soundUploadButton.addEventListener('click', () => soundFileInput.click());
soundFileInput.addEventListener('change', async () => {
	const file = soundFileInput.files?.[0];
	if (!file) return;
	soundStatus.textContent = '';
	soundUploadButton.disabled = true;
	soundResetButton.disabled = true;
	try {
		if (file.size > 2 * 1024 * 1024) throw new Error('Choose a sound smaller than 2 MB.');
		if (!file.size) throw new Error('This file is empty. Choose another sound.');
		const types: { [extension: string]: string } = { mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac' };
		const type = file.type.startsWith('audio/') ? file.type : types[file.name.split('.').pop()!.toLowerCase()];
		if (!type) throw new Error('Choose an audio file, such as MP3 or WAV.');
		soundStatus.textContent = 'Checking sound…';
		const data = await new Promise<string>((resolve, reject) => {
			const reader = new FileReader();
			reader.onload = () => resolve(reader.result as string);
			reader.onerror = () => reject(new Error('Could not read this file. Try again.'));
			reader.readAsDataURL(new Blob([file], { type }));
		});
		await validateSound(data);
		try { saveCustomSound(file.name, data); }
		catch { throw new Error('Not enough local storage. Try a smaller sound file.'); }
		soundPreview?.pause();
		soundStatus.textContent = 'Custom sound saved.';
	} catch (error) {
		soundStatus.textContent = error instanceof Error ? error.message : 'Could not save this sound.';
	} finally {
		soundFileInput.value = '';
		soundUploadButton.disabled = false;
		updateSoundControls();
	}
});
document.getElementById('previewAlertSound')!.addEventListener('click', async () => {
	soundPreview?.pause();
	soundPreview = new Audio(getAlertSoundSource());
	soundPreview.volume = Math.max(0, Math.min(1, Number(localStorage.getItem('soundVolumeSlider') ?? '0.2')));
	try {
		await soundPreview.play();
		soundStatus.textContent = 'Playing preview.';
	} catch { soundStatus.textContent = 'Could not play this sound. Try another file or use the default.'; }
});
soundResetButton.addEventListener('click', () => {
	resetCustomSound();
	soundPreview?.pause();
	updateSoundControls();
	soundStatus.textContent = 'Default sound restored.';
});

function syncSettingValues() {
	document.querySelectorAll<HTMLInputElement>('#settings-content input[data-range]').forEach(input => {
		const range = document.getElementById(input.dataset.range!) as HTMLInputElement;
		input.value = String(Math.round(Number(range.value) * (range.id === 'soundVolumeSlider' ? 100 : 1)));
		input.parentElement?.querySelectorAll<HTMLButtonElement>('.number-step').forEach(button => {
			button.disabled = button.dataset.direction === 'up'
				? input.valueAsNumber >= Number(input.max) : input.valueAsNumber <= Number(input.min);
		});
	});
}

document.querySelectorAll<HTMLInputElement>('#settings-content input[data-range]').forEach(input => {
	const control = document.createElement('div');
	control.className = 'setting-number';
	input.before(control);
	control.appendChild(input);
	for (const direction of ['up', 'down']) {
		const button = document.createElement('button');
		button.type = 'button';
		button.className = 'number-step number-step-' + direction;
		button.dataset.direction = direction;
		button.setAttribute('aria-label', (direction === 'up' ? 'Increase ' : 'Decrease ') + input.getAttribute('aria-label'));
		button.textContent = direction === 'up' ? '▴' : '▾';
		button.addEventListener('click', () => {
			if (input.value === '') syncSettingValues();
			if (direction === 'up') input.stepUp(); else input.stepDown();
			input.dispatchEvent(new Event('change', { bubbles: true }));
		});
		control.appendChild(button);
	}
	input.addEventListener('change', () => {
		const range = document.getElementById(input.dataset.range!) as HTMLInputElement;
		if (input.value === '' || !Number.isFinite(input.valueAsNumber)) { syncSettingValues(); return; }
		const factor = range.id === 'soundVolumeSlider' ? 100 : 1;
		const value = input.valueAsNumber / factor;
		const step = Number(range.step);
		range.value = String(Number((Number(range.min) + Math.round((value - Number(range.min)) / step) * step).toFixed(6)));
		range.dispatchEvent(new Event('input', { bubbles: true }));
	});
});

$("input[type=range]").on("input", function() {
	var rangeId = $(this).attr("id");
	var rangeValue = $(this).val();

	localStorage.setItem(rangeId, rangeValue);
	$("#" + rangeId + "Output").val(rangeValue);
	syncSettingValues();
});

document.querySelectorAll<HTMLButtonElement>('.settings-tabs [role="tab"]').forEach(tab => {
	const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.settings-tabs [role="tab"]'));
	tab.addEventListener('click', () => {
		tabs.forEach(other => {
			const selected = other === tab;
			other.setAttribute('aria-selected', String(selected));
			other.tabIndex = selected ? 0 : -1;
			document.getElementById(other.getAttribute('aria-controls')!)!.hidden = !selected;
		});
		document.querySelector('.settings-scroll')!.scrollTop = 0;
		updateScrollHeight();
	});
	tab.addEventListener('keydown', event => {
		if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
		event.preventDefault();
		const index = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 :
			(tabs.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
		tabs[index].click(); tabs[index].focus();
	});
});

$("#compareImages").on("change", async function() {
	var firstImage;
	var secondImage;

	if (this.files.length > 1) {
		for (var i = 0; i < this.files.length - 1; i++) {
			if (i == 0) {
				firstImage = await ImageReader.imageToBase64(this.files[i]);
			}

			secondImage = await ImageReader.imageToBase64(this.files[i + 1]);

			console.log("First Image: " + firstImage);
			console.log("Second Image: " + secondImage);
			firstImage = await ImageReader.generateMatchingImage(firstImage, secondImage);
		}

		window.open(firstImage, '_blank');
	}
});

$("#exportPresets").on("click", async function() {
	const fileContent = localStorage.getItem("savedPresets") ?? '';
	const bb = new Blob([fileContent], { type: 'text/plain' });
	let a = document.createElement('a');
	a.download = 'buff_presets.txt';
	a.href = window.URL.createObjectURL(bb);
	a.click();
	a.remove();
});

$("#importPresetButton").on("click", function() {
	(document.getElementById('importPresets') as HTMLInputElement).click();
});

document.querySelectorAll<HTMLButtonElement>('.preset-tabs [role="tab"]').forEach(tab => {
	tab.addEventListener('click', () => {
		document.querySelectorAll<HTMLButtonElement>('.preset-tabs [role="tab"]').forEach(other => {
			const selected = other === tab;
			other.setAttribute('aria-selected', String(selected));
			other.tabIndex = selected ? 0 : -1;
			document.getElementById(other.getAttribute('aria-controls')!)!.hidden = !selected;
		});
	});
	tab.addEventListener('keydown', event => {
		if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
		event.preventDefault();
		const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.preset-tabs [role="tab"]'));
		const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs[1] : tabs.find(other => other !== tab)!;
		next.click();
		next.focus();
	});
});

document.querySelector('.form-presets')?.addEventListener('submit', event => {
	event.preventDefault();
	document.getElementById('savePreset')!.click();
});

document.addEventListener('click', event => {
	const menu = document.querySelector<HTMLDetailsElement>('.preset-menu');
	if (menu && (!menu.contains(event.target as Node) || (event.target as HTMLElement).closest('button'))) menu.open = false;
});

$("#importPresets").on("change", async function() {
	if (!this.files?.[0]) return;
	readFile(this.files[0], (data) => {
		try {
			const imported = importPresets(data, savedPresets, uuid);
			localStorage.setItem("savedPresets", JSON.stringify(imported));
			loadPresetDropdown(true);
		} catch (error) {
			window.alert('Could not import presets. Choose a valid exported preset or preset collection.');
		}
		this.value = '';
	});
});

$("#exportPreset").on("click", function() {
	const preset = savedPresets.find(p => p.id == presetId);
	if (!preset) return;
	const blob = new Blob([JSON.stringify(preset, null, 2)], { type: 'application/json' });
	const url = window.URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.download = (preset.presetName.replace(/[^a-z0-9_-]/gi, '_') || 'preset') + '.json';
	link.href = url;
	link.click();
	setTimeout(() => window.URL.revokeObjectURL(url), 1000);
});

$("#interfaceScalingDropdown").change(async function() {
	localStorage.setItem("interfaceScalingDropdown", this.value);
	await main.loadImages();
});

export function readFile(file: File, callback: (data: string) => void) {
    let reader = new FileReader();

    reader.onloadend = function() {
      callback(reader.result as string);
    }

    reader.readAsText(file);
}
