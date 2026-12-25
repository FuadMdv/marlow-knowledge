import { FileText, MessagesSquare, NotebookText } from "lucide-react";
import type { Source } from "@/lib/types";

export const SOURCE_LABEL: Record<Source, string> = { drive: "Google Drive", notion: "Notion", slack: "Slack" };
export const SOURCE_ICON = { drive: FileText, notion: NotebookText, slack: MessagesSquare };
