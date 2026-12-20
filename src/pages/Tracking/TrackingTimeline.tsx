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

function Timeline({ events, orientation }: { events: TrackingEvent[]; orientation: "vertical" | "horizontal" }) {
  if (!events.length) return <p className="text-sm text-slate-500">ยังไม่มีประวัติสถานะ</p>;
  const horizontal = orientation === "horizontal";
  return <div className={horizontal ? "overflow-x-auto pb-3" : ""}>
    <Stepper orientation={orientation} activeStep={events.length - 1} alternativeLabel={horizontal} sx={{ ...(horizontal ? { minWidth: Math.max(400, events.length * 180) } : {}), "& .MuiStepLabel-label, & .MuiTypography-root": { fontFamily: "inherit" } }}>
      {events.map((event) => <Step key={event.id}>
        <StepLabel optional={<Typography variant="caption" color="text.secondary" component="div">{formatTime(event.datetime)}{event.warehouse_name && <><br />{event.warehouse_name}</>}</Typography>}>
          {event.status_message || `สถานะ ${event.status_id}`}
        </StepLabel>
      </Step>)}
    </Stepper>
  </div>;
}

export function VerticalTimeline({ events }: { events: TrackingEvent[] }) {
  return <Timeline events={events} orientation="vertical" />;
}

export function HorizontalTimeline({ events }: { events: TrackingEvent[] }) {
  return <Timeline events={events} orientation="horizontal" />;
}
