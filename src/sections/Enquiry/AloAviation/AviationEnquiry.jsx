import { useEffect, useMemo, useState } from "react";
import Pagination from "@mui/material/Pagination";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import InboxOutlinedIcon from "@mui/icons-material/InboxOutlined";
import axiosInstance from "../../../api/axiosInstance";
import Loader from "../../../component/loader/Loader";
import { hasActionAccess } from "../../utils/permissions";

const AVIATION_ENQUIRY_URL = "https://api.alosodt.com/api/v1/enroll-forms";
const PAGE_SIZE = 10;

const paginationTheme = createTheme({
  components: {
    MuiPaginationItem: {
      styleOverrides: {
        root: {
          borderRadius: "8px",
          border: "1px solid #e5e7eb",
          color: "#1f2937",
          "&.Mui-selected": {
            background: "linear-gradient(to bottom, #144196, #061530)",
            color: "#fff",
            border: "none",
          },
        },
      },
    },
  },
});

const getRecords = (responseData) => {
  const collectionKeys = [
    "enrollForms",
    "enrollforms",
    "forms",
    "enrollments",
    "students",
    "records",
    "data",
    "items",
    "results",
  ];

  const findRecords = (payload) => {
    if (Array.isArray(payload)) {
      return payload.filter(
        (record) => record && typeof record === "object" && !Array.isArray(record),
      );
    }

    if (!payload || typeof payload !== "object") {
      return [];
    }

    for (const key of collectionKeys) {
      if (Array.isArray(payload[key])) {
        return findRecords(payload[key]);
      }
    }

    for (const key of ["data", "result", "response"]) {
      if (payload[key] && typeof payload[key] === "object") {
        const records = findRecords(payload[key]);
        if (records.length > 0) {
          return records;
        }
      }
    }

    return [];
  };

  return findRecords(responseData);
};

const formatColumnName = (key) =>
  key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const formatCellValue = (value, key) => {
  if (value === null || value === undefined || value === "") {
    return "-";
  }

  if (
    typeof value === "string" &&
    /(date|created|submitted|updated)/i.test(key) &&
    !Number.isNaN(Date.parse(value))
  ) {
    return new Date(value).toLocaleDateString();
  }

  if (typeof value === "object") {
    return JSON.stringify(value);
  }

  return String(value);
};

const AviationEnquiry = () => {
  const canView = hasActionAccess("/enquiry/aviation", "view");
  const [records, setRecords] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    const fetchEnquiries = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await axiosInstance.get(AVIATION_ENQUIRY_URL, {
          params: { page, limit: PAGE_SIZE },
        });
        if (isMounted) {
          const nextRecords = getRecords(response.data);
          setRecords(nextRecords);
          setTotalPages(
            response.data?.pagination?.totalPages ??
              Math.ceil(
                (response.data?.pagination?.totalRecords ?? nextRecords.length) /
                  PAGE_SIZE,
              ),
          );
        }
      } catch (requestError) {
        if (isMounted) {
          setError(
            requestError?.response?.data?.message ||
              requestError?.message ||
              "Failed to load Aviation enquiries.",
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchEnquiries();

    return () => {
      isMounted = false;
    };
  }, [page]);

  const columns = useMemo(() => {
    const keys = [...new Set(records.flatMap((record) => Object.keys(record || {})))]
      .filter((key) => !["_id", "__v", "deleted", "updatedAt"].includes(key));
    const preferredKeys = [
      "createdAt",
      "name",
      "fullName",
      "studentName",
      "firstName",
      "phoneNumber",
      "phone",
      "email",
    ];
    const preferred = preferredKeys.filter((key) => keys.includes(key));
    const remaining = keys.filter((key) => !preferred.includes(key));

    return [...preferred, ...remaining];
  }, [records]);

  if (!canView) {
    return <div>You don't have permission to view enquiries.</div>;
  }

  return (
    <div
      className="px-4 sm:px-5 pt-5 sm:pt-6 pb-[100px] bg-[#f6f7fb] min-h-full"
      style={{ fontFamily: '"Poppins", sans-serif' }}
    >
      <h4 className="text-[22px] sm:text-[26px] font-semibold text-[#123d84]">
        Alo Aviation Enquiry
      </h4>

      <div className="mt-4 sm:mt-5 bg-white border border-[#eef0f5] rounded-xl overflow-hidden">
        <div className="overflow-x-auto w-full">
          <table className="w-full border-collapse" style={{ minWidth: "700px" }}>
            <thead>
              <tr className="bg-gradient-to-b from-[#144196] to-[#0b2456]">
                {columns.map((column) => (
                  <th
                    key={column}
                    className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wide text-white text-left"
                  >
                    {formatColumnName(column)}
                  </th>
                ))}
              </tr>
            </thead>
            {loading ? (
              <tbody>
                <tr>
                  <td colSpan={Math.max(columns.length, 1)} className="text-center py-16">
                    <Loader />
                  </td>
                </tr>
              </tbody>
            ) : error ? (
              <tbody>
                <tr>
                  <td
                    colSpan={Math.max(columns.length, 1)}
                    className="text-center py-10 px-4 text-sm text-red-600"
                    role="alert"
                  >
                    {error}
                  </td>
                </tr>
              </tbody>
            ) : (
              <tbody>
                {records.length > 0 ? (
                  records.map((record, index) => (
                    <tr
                      key={record?._id || `${page}-${index}`}
                      className="border-b border-[#f0f1f5] last:border-0 hover:bg-[#f5f8ff] transition-colors"
                    >
                      {columns.map((column) => (
                        <td
                          key={column}
                          className="px-4 py-3.5 text-sm text-[#374151] break-words"
                        >
                          {formatCellValue(record?.[column], column)}
                        </td>
                      ))}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={Math.max(columns.length, 1)} className="text-center py-16">
                      <InboxOutlinedIcon sx={{ fontSize: 32, color: "#c2c8d4" }} />
                      <p className="text-sm text-[#9ca3af] font-medium mt-2">No Data Found</p>
                    </td>
                  </tr>
                )}
              </tbody>
            )}
          </table>
        </div>
      </div>

      {totalPages > 1 && (
        <ThemeProvider theme={paginationTheme}>
          <div className="flex justify-end mt-4">
            <Pagination
              count={totalPages}
              page={page}
              onChange={(event, value) => setPage(value)}
              showFirstButton
              showLastButton
            />
          </div>
        </ThemeProvider>
      )}
    </div>
  );
};

export default AviationEnquiry;