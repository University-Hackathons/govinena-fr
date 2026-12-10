/**
 * Schemas keep their English messages (shared with tests and server-side checks). Known
 * messages map to translation keys; anything unmapped is shown as-is, never hidden.
 */
export const validationKeys: Record<string, string> = {
  "Select a crop.": "selectCrop",
  "Enter a quantity above 0 and up to 1,000,000 kg, with at most 3 decimal places.": "quantity",
  "Remove control characters.": "controlCharacters",
  "Enter a valid date and time.": "validDateTime",
  "Select a district.": "selectDistrict",
  "Enter at least 2 characters.": "minTwoCharacters",
  "Choose a valid location or remove the pin.": "validLocation",
  "Choose a valid map location or remove the pin.": "validLocation",
  "Choose a location or remove the pin.": "locationOrRemove",
  "Harvest cannot be in the future.": "harvestFuture",
  "Sale deadline must be after harvest.": "deadlineAfterHarvest",
  "Choose a future deadline for an available or reserved batch.": "futureDeadline",
  "Expired batches must have reached their deadline.": "expiredDeadline",
  "Check the highlighted fields and try again.": "checkFields",
};
