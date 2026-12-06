import { useState } from "react";
import dayjs, { Dayjs } from "dayjs";
import { DatePicker as MuiDatePicker } from "@mui/x-date-pickers/DatePicker";

type DatePickerVariant = "default" | "compact" | "form";

type DatePickerProps = {
  value: string | null | undefined;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  variant?: DatePickerVariant;

  // เพิ่มไว้สำหรับ disable วันที่บางวัน เช่น วันที่รถไม่เข้า
  shouldDisableDate?: (day: Dayjs) => boolean;

  // เผื่อใช้กันเลือกก่อน/หลังวันที่กำหนด
  minDate?: string | null;
  maxDate?: string | null;
};

const getDatePickerSx = (variant: DatePickerVariant) => {
  const isCompact = variant === "compact";
  const height = isCompact ? "36px" : "40px";
  const radius = isCompact ? "8px !important" : "12px !important";

  return {
    width: "100%",

    "& .MuiInputBase-root, & .MuiOutlinedInput-root": {
      height,
      minHeight: height,
      borderRadius: radius,
      backgroundColor: "#fff",
      fontSize: isCompact ? "13px" : "14px",
      color: "#0f172a",
      fontFamily: "inherit",
      overflow: "hidden",
      cursor: "pointer",
      boxSizing: "border-box",
    },

    "& .MuiOutlinedInput-notchedOutline": {
      borderColor: "#e2e8f0 !important",
      borderWidth: "1px !important",
      borderRadius: radius,
    },

    "& fieldset": {
      borderColor: "#e2e8f0 !important",
      borderRadius: radius,
    },

    "& .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline": {
      borderColor: "#cbd5e1 !important",
    },

    "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline": {
      borderColor: "#60a5fa !important",
      borderWidth: "1px !important",
    },

    "& .MuiOutlinedInput-root.Mui-focused": {
      boxShadow: "0 0 0 2px #dbeafe",
    },

    "& .MuiInputBase-input": {
      height,
      minHeight: height,
      boxSizing: "border-box",
      padding: isCompact ? "0 10px" : "0 12px",
      fontSize: isCompact ? "13px" : "14px",
      lineHeight: isCompact ? "36px" : "normal",
      color: "#0f172a",
      cursor: "pointer",
    },

    "& .MuiInputBase-input::placeholder": {
      color: "#94a3b8",
      opacity: 1,
    },

    "& .MuiInputAdornment-root": {
      height,
      maxHeight: height,
    },

    "& .MuiIconButton-root": {
      width: isCompact ? "28px" : "32px",
      height: isCompact ? "28px" : "32px",
      color: "#64748b",
      padding: isCompact ? "4px" : "6px",
      marginRight: isCompact ? "2px" : "4px",
    },

    "& .MuiSvgIcon-root": {
      fontSize: isCompact ? "18px" : "20px",
    },
  };
};

export default function DatePicker({
  value,
  onChange,
  placeholder = "เลือกวันที่",
  disabled = false,
  required = false,
  variant = "default",
  shouldDisableDate,
  minDate,
  maxDate,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);

  const parsedValue = value ? dayjs(value) : null;
  const parsedMinDate = minDate ? dayjs(minDate) : undefined;
  const parsedMaxDate = maxDate ? dayjs(maxDate) : undefined;

  return (
    <MuiDatePicker
      open={open}
      onOpen={() => {
        if (!disabled) setOpen(true);
      }}
      onClose={() => setOpen(false)}
      value={parsedValue}
      onChange={(date: Dayjs | null) => {
        onChange(date ? date.format("YYYY-MM-DD") : "");
        setOpen(false);
      }}
      format="YYYY-MM-DD"
      disabled={disabled}
      shouldDisableDate={shouldDisableDate}
      minDate={parsedMinDate}
      maxDate={parsedMaxDate}
      slotProps={{
        textField: {
          fullWidth: true,
          size: "small",
          required,
          onClick: () => {
            if (!disabled) setOpen((prev) => !prev);
          },
          slotProps: {
            htmlInput: {
              placeholder,
              readOnly: true,
            },
          },
          sx: getDatePickerSx(variant),
        },
        openPickerButton: {
          onClick: (e) => {
            e.stopPropagation();
            if (!disabled) setOpen((prev) => !prev);
          },
        },
      }}
    />
  );
}
