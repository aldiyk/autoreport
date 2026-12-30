import { SearchX } from "lucide-react";
import { Card, EmptyState, LinkButton } from "@/components/ui";

export default function NotFound() {
  return (
    <Card>
      <EmptyState icon={SearchX} title="Запись не найдена" text="Возможно, её удалили или ссылка неверна." action={<LinkButton href="/dashboard">На главную</LinkButton>} />
    </Card>
  );
}
