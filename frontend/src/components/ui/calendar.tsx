"use client";

import { DayPicker, type DayPickerProps } from "react-day-picker";

export function Calendar(props: DayPickerProps) {
  return <DayPicker showOutsideDays fixedWeeks {...props} />;
}
