import { formatThaiNumber } from "../../../utils/textSanitizer";

type ReceiveSaveButtonProps = { count: number; disabled: boolean; onClick: () => void };

export default function ReceiveSaveButton({ count, disabled, onClick }: ReceiveSaveButtonProps) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="h-9 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300">
      บันทึก ({formatThaiNumber(count)})
    </button>
  );
}
