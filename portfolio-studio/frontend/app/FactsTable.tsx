import { Table } from "@mantine/core";
import type { FactRow } from "../../shared/clips";

interface FactsTableProps {
  /** The heading of the file as it is before the conversion. */
  from: string;
  columns: string[];
  rows: FactRow[];
}

/** What a conversion does to a file. A value that differs from the first column's stands out. */
export function FactsTable({ from: before, columns, rows }: FactsTableProps) {
  return (
    <Table fz="sm" verticalSpacing={3} layout="fixed">
      <Table.Thead>
        <Table.Tr>
          <Table.Th w={110} />
          {[before, ...columns].map((heading) => (
            <Table.Th key={heading}>{heading}</Table.Th>
          ))}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {rows.map(({ label, from, to }) => (
          <Table.Tr key={label}>
            <Table.Td c="dimmed">{label}</Table.Td>
            <Table.Td>{from}</Table.Td>
            {to.map((value, at) =>
              value === null || value === from ? (
                <Table.Td key={at} c="dimmed">
                  {value ?? "Not usable"}
                </Table.Td>
              ) : (
                <Table.Td key={at} fw={600}>
                  {value}
                </Table.Td>
              ),
            )}
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}
