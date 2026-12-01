import { Button } from "~/common/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/common/components/ui/dialog";

/** 대시보드 삭제 확인 창 (홈 목록·대시보드 화면 공용). 삭제는 되돌릴 수 없음을 알림 */
export function DeleteDashboardDialog({
  name,
  open,
  onOpenChange,
  onConfirm,
  pending = false,
}: {
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  pending?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[380px] rounded-xl shadow-lg">
        <DialogHeader>
          <DialogTitle>대시보드를 삭제할까요?</DialogTitle>
          <DialogDescription>
            <span className="font-medium text-foreground">“{name}”</span> 대시보드와 그 안에 저장된 데이터가 모두 지워지며, 되돌릴 수 없습니다.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>
            취소
          </Button>
          <Button variant="destructive" onClick={onConfirm} disabled={pending}>
            {pending ? "삭제 중…" : "삭제"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
