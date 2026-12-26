import Stepper from "@mui/material/Stepper";
import Step from "@mui/material/Step";
import StepLabel from "@mui/material/StepLabel";
import Typography from "@mui/material/Typography";

export type TrackingEvent = { id: number; status_id: number; status_message: string; datetime: string | null; warehouse_name: string | null };

const formatTime = (value: string | null) => {
  if (!value) return "ไม่ระบุวันเวลา";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" });
};

export function TrackingTimeline({ events }: { events: TrackingEvent[] }) {
  if (!events.length) return <p className="text-sm text-slate-500">ยังไม่มีประวัติสถานะ</p>;
  return (
    <Stepper orientation="vertical" activeStep={events.length - 1} sx={{
      "& .MuiStepLabel-root": { py: 0.75 },
      "& .MuiStepLabel-label": { fontFamily: "inherit", fontSize: 13 },
      "& .MuiTypography-root": { fontFamily: "inherit", fontSize: 12, lineHeight: 1.5 },
      "& .MuiStepIcon-root": { fontSize: 22 },
      "& .MuiStepConnector-root": { ml: "11px" },
      "& .MuiStepConnector-line": { minHeight: 18 },
    }}>
      {events.map((event) => <Step key={event.id}>
        <StepLabel optional={<Typography variant="caption" color="text.secondary" component="div">{formatTime(event.datetime)}{event.warehouse_name && <><br />{event.warehouse_name}</>}</Typography>}>
          {event.status_message || `สถานะ ${event.status_id}`}
        </StepLabel>
      </Step>)}
    </Stepper>
  );
}
