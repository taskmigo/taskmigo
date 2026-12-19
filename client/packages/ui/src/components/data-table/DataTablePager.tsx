import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@taskmigo/shadcn/pagination";
import { Select, SelectItem, SelectTrigger, SelectValue } from "@taskmigo/shadcn/select";
import { cn } from "cn";
import { useUiLabels } from "../../labels/UiLabels";
import { SelectContent } from "../select/SelectContent";

export interface Pager {
  previousPage: () => void;
  nextPage: () => void;
  getCanPreviousPage: () => boolean;
  getCanNextPage: () => boolean;
  setPageSize: (pageSize: number) => void;
}

const unavailable = "pointer-events-none opacity-50";
const defaultPageSizes = [10, 20, 50, 100];

/** The Shadcn data-table footer controls: a rows-per-page selector beside the Previous and Next buttons. */
export function DataTablePager({
  pager,
  pageSize,
  className,
}: {
  pager: Pager;
  pageSize: number | undefined;
  className?: string;
}) {
  const labels = useUiLabels().pagination;
  const canPrevious = pager.getCanPreviousPage();
  const canNext = pager.getCanNextPage();

  const sizes =
    pageSize === undefined || defaultPageSizes.includes(pageSize)
      ? defaultPageSizes
      : [...defaultPageSizes, pageSize].toSorted((a, b) => a - b);

  return (
    <div className={cn("flex items-center gap-4", className)}>
      {pageSize !== undefined && (
        <div className="flex items-center gap-2 text-sm text-foreground">
          <span id="data-table-page-size">{labels.rowsPerPage}</span>
          <Select
            items={sizes.map((size) => ({ value: size, label: String(size) }))}
            value={pageSize}
            onValueChange={(next) => {
              if (next !== null) {
                pager.setPageSize(next);
              }
            }}
          >
            <SelectTrigger size="sm" aria-labelledby="data-table-page-size" className="w-20">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sizes.map((size) => (
                <SelectItem key={size} value={size}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <Pagination aria-label={labels.label} className="mx-0 w-auto">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href="#"
              text={labels.previous}
              aria-label={labels.previousPage}
              aria-disabled={!canPrevious}
              tabIndex={canPrevious ? undefined : -1}
              className={canPrevious ? undefined : unavailable}
              onClick={(event) => {
                event.preventDefault();
                if (canPrevious) {
                  pager.previousPage();
                }
              }}
            />
          </PaginationItem>
          <PaginationItem>
            <PaginationNext
              href="#"
              text={labels.next}
              aria-label={labels.nextPage}
              aria-disabled={!canNext}
              tabIndex={canNext ? undefined : -1}
              className={canNext ? undefined : unavailable}
              onClick={(event) => {
                event.preventDefault();
                if (canNext) {
                  pager.nextPage();
                }
              }}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}
