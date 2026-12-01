import React, { useEffect, useRef, useState } from "react";
import styles from "./Attendance.module.css";
import { FaArrowRight } from "react-icons/fa";
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import { BiSearchAlt } from "react-icons/bi";
import { useNavigate } from "react-router-dom";
import Pagination from '@mui/material/Pagination';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { FormControl, InputLabel, MenuItem, Select, IconButton } from '@mui/material';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import { excelAttendance, getAttendance, getAttendancerate, getCourseBatch, getCampusSettingsApi } from "../../api/Serviceapi";
import CheckInVerification from "./CheckInVerification";
import CampusSettingsDialog from "./CampusSettingsDialog";
import { FiMapPin, FiAlertTriangle } from "react-icons/fi";
import CloseIcon from '@mui/icons-material/Close';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs from 'dayjs';
import nodata from '../../assets/nodata.jpg'
import Loader from "../../component/loader/Loader";
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import { IoClose } from "react-icons/io5";
import { MdOutlineFileDownload } from "react-icons/md";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import TrendingUpOutlinedIcon from '@mui/icons-material/TrendingUpOutlined';
import EventBusyOutlinedIcon from '@mui/icons-material/EventBusyOutlined';
import PersonOffOutlinedIcon from '@mui/icons-material/PersonOffOutlined';
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined';
import { hasActionAccess } from "../utils/permissions";


const theme = createTheme({
  components: {
    MuiPaginationItem: {
      styleOverrides: {
        root: {
          borderRadius: '8px',
          border: '1px solid #e5e7eb',
          color: '#1f2937', // text-gray-800
          '&.Mui-selected': {
            background: 'linear-gradient(to bottom, #144196, #0b2456)',
            color: '#fff',
            border: 'none',
          },
          '&:hover': {
            backgroundColor: '#f3f4f6', // hover:bg-gray-100
          },
        },
      },
    },
  },
});
const Attandance = () => {
  const canView = hasActionAccess("/attendence", "view");

  const canViewLeaveRequests = hasActionAccess(
    "/attendence/leaverequest",
    "view",
  );
  // Campus geofence for student check-in (the API also limits this to admins)
  const canEditCampus = hasActionAccess("/attendence", "edit");
  const [campus, setCampus] = useState(null);
  const [campusOpen, setCampusOpen] = useState(false);

  useEffect(() => {
    if (!canEditCampus) return;
    getCampusSettingsApi()
      .then((res) => setCampus(res?.data?.data || null))
      .catch((err) => console.error("Campus settings:", err?.response?.data || err));
  }, [canEditCampus]);
  const [limit, setlimit] = useState(10);
  const [totallist, settotal] = useState(0);
  const [totalpages, setpage] = useState(0);
  const [offset, setoffset] = useState(1);
  const [showtable, setshowtable] = useState(false);
  const [showreq, setshowreq] = useState(false);
  const navigate = useNavigate()
  const [list, setList] = useState([])
  const [rate, setRate] = useState()
  const [batches, setBatches] = useState([])
  const [courseOptions, setCourseOptions] = useState([])
  // const [batchId, setBatchId] = useState('')
  // const [courseId, setCourseId] = useState('')
  // const [date, setDate] = useState('')
  const [open, setOpen] = useState(false)
  const [deleteevent, setDelete] = useState(false)
  const [loading, setLoading] = useState(false)
  // const [status, setStatus] = useState('');
  // Not persisted (unlike the fields below) — the primary batch should win
  // as the default on every fresh visit, not whatever was last picked.
  const [courseId, setCourseId] = useState('');
  const [batchId, setBatchId] = useState('');
  // See fetchBatches' finally block for why the list/rate fetches wait on this.
  const [batchesLoaded, setBatchesLoaded] = useState(false);
  const [status, setStatus] = useState(() => localStorage.getItem('att_status') || 'false');
  // Always defaults to today - never restored from localStorage, so a
  // stale saved date can't leave the filter pointed at an old day.
  const [date, setDate] = useState(() => dayjs().format('YYYY-MM-DD'));
  const [searchText, setSearchText] = useState(() => localStorage.getItem('att_searchText') || '');



  // Calculate visible range
  const startIndex = (offset - 1) * limit + 1;
  const endIndex = Math.min(offset * limit, totallist);

  function handleClick(date, courseId, batchId, searchText) {
    const params = new URLSearchParams();

    // if (date) params.append("date", date);
    if (courseId) params.append("courseId", courseId);
    if (batchId) params.append("batchId", batchId);
    if (searchText) params.append("search", searchText);

    navigate(`/attendence/leaverequest?${params.toString()}`);
  }

  useEffect(() => {
    const totalPages = Math.ceil(totallist / limit);
    setpage(totalPages);
  }, [totallist, limit]);


  const handlePageChange = (event, value) => {
    setList([]);
    if (value === offset) {
      // same page clicked -> call API again
      getAttendanceList()
    } else {
      setoffset(value); // triggers useEffect when page changes
    }
  };

  // const [searchText, setSearchText] = useState('');


  const handleSearchChange = (e) => {
    setoffset(1)
    setSearchText(e.target.value);
    setList([])

  };

  useEffect(() => {
    localStorage.setItem('att_status', status);
    localStorage.setItem('att_searchText', searchText);
  }, [status, searchText]);


  const handleBatchChange = (event) => {
    // courseOptions are re-derived reactively (see the batchId/batches effect below)
    setBatchId(event.target.value);
    setCourseId("");
    setoffset(1);
  };

  const handlecourseChange = (event) => {
    setCourseId(event.target.value);
    setoffset(1);
  };

  // useEffect(() => {
  //   setDate(dayjs().format("YYYY-MM-DD"));
  // }, []);


  useEffect(() => {
    fetchBatches()
  }, []);

  // Batch drives the filter now — a batch's own `courses` array supplies
  // the course dropdown's options, so no separate per-batch fetch is needed.
  let fetchBatches = async () => {
    try {
      const res = await getCourseBatch();
      const list = Array.isArray(res?.data?.data) ? res.data.data : [];
      setBatches(list);

      // Default the filter to the primary batch on first load — batchId
      // isn't persisted, so this is the only thing that sets it initially.
      if (!batchId) {
        const primary = list.find((b) => b.isPrimary);
        if (primary) setBatchId(primary._id);
      }
    } catch (error) {
      console.error("error", error.response?.data || error);
    } finally {
      // Gate the list/rate fetches on this instead of firing on mount with
      // batchId still '' — that fired an unfiltered request racing the
      // later batchId-filtered one, and whichever resolved last won,
      // sometimes leaving the table showing every batch while the stat
      // cards (which raced independently) showed the correct batch's count.
      setBatchesLoaded(true);
    }
  };

  // Re-derive course options whenever batchId or the batch list changes
  // (covers the primary-batch default kicking in once batches finish
  // loading), and drop courseId if it no longer belongs to this batch.
  useEffect(() => {
    if (!batchId) {
      setCourseOptions([]);
      return;
    }
    const selectedBatch = batches.find((b) => b._id === batchId);
    const options = selectedBatch?.courses || [];
    setCourseOptions(options);
    if (courseId && !options.some((c) => c.courseId === courseId)) {
      setCourseId('');
    }
  }, [batchId, batches]);


  useEffect(() => {
    if (!date || !batchesLoaded) return;
    getAttendanceList()
  }, [offset, searchText, courseId, batchId, date, status, batchesLoaded])
  // Filters can change faster than a request resolves (e.g. switching
  // batches while the previous batch's fetch is still in flight). Without
  // this, whichever response lands last wins the state update - even if
  // it's the stale one - showing the wrong batch's students. This token
  // makes only the most recently *issued* request's response get applied.
  const listRequestRef = useRef(0);
  let getAttendanceList = async () => {
    const requestId = ++listRequestRef.current;
    setLoading(true);
    try {
      let res = await getAttendance(limit, offset - 1, searchText, courseId, batchId, date, status)
      if (requestId !== listRequestRef.current) return;
      setList(res.data?.data?.data)
      settotal(res.data?.data?.totalCount)
    } catch (err) {
      console.log(err)
    } finally {
      if (requestId === listRequestRef.current) setLoading(false);
    }
  }

  const handleClearSearch = () => {
    setList([])
    setSearchText('');
    setoffset(1);
  };
  useEffect(() => {
    if (!date || !batchesLoaded) return;

    getattendancerate(date, courseId, batchId)
  }, [date, courseId, batchId, batchesLoaded])

  const [rateLoading, setRateLoading] = useState(false)
  // Same stale-response race as getAttendanceList, for the stat cards.
  const rateRequestRef = useRef(0);
  let getattendancerate = async () => {
    const requestId = ++rateRequestRef.current;
    setRateLoading(true)
    try {
      let res = await getAttendancerate(date, courseId, batchId)
      if (requestId !== rateRequestRef.current) return;
      console.log(res.data?.data, 'j')
      setRate(res.data?.data)
    } catch (err) {
      console.log(err)
    } finally {
      if (requestId === rateRequestRef.current) setRateLoading(false);
    }
  }

  const formatTime = (dateString) => {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) {
      return "Invalid Date";
    }
    return date.toLocaleString("en-US", {
      hour: "numeric",
      minute: "numeric",
      // second: "numeric",
      hour12: true,
      timeZone: "UTC",
    });
  };

  // "2026-12-01T00:00:00Z" -> "01 Dec 2026"
  const formatDay = (value) => {
    if (!value) return "-";
    const d = new Date(value);
    if (isNaN(d.getTime())) return String(value).split("T")[0];
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  };




  const statusChange = (event) => {
    setStatus(event.target.value);
    setoffset(1)
  }
  const handlefilterSearch = () => {
    setCourseId('');
    setBatchId('');
    setCourseOptions([]);
    setStatus(false);
    setDate(dayjs().format('YYYY-MM-DD'));
    setSearchText('');

    localStorage.removeItem('att_status');
    localStorage.removeItem('att_searchText');
  };

  let getExcel = async () => {
    if (!canView) return;
    try {
      let res = await excelAttendance(searchText, courseId, batchId, date, status);
      console.log("Axios response:", res);

      // The Base64 string is here
      let base64String = res.data.data;

      if (!base64String) {
        toast.error("No Excel file data found");
        return;
      }

      // Clean (just in case)
      base64String = base64String.replace(/\s/g, "");

      // Convert Base64 → Blob
      const byteCharacters = atob(base64String);
      const byteNumbers = new Array(byteCharacters.length)
        .fill()
        .map((_, i) => byteCharacters.charCodeAt(i));
      const byteArray = new Uint8Array(byteNumbers);

      const blob = new Blob([byteArray], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      // Trigger download
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "userDetails.xlsx";
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (err) {
      console.log("Error downloading Excel:", err);
    }
  };
  if (!canView) {
    return <div>You don't have permission to view attendance.</div>;
  }
  return (
    <div className={styles.container}>
      <ToastContainer />
      <div className={styles.attendancetop}>
        <div className={`${styles.attendanceleft} ${styles.headingRow}`}>
          <div>
            <p>Attendance</p>
            <span className={styles.pageSubtitle}>
              Daily check-ins for {formatDay(date || dayjs().format("YYYY-MM-DD"))}
            </span>
          </div>
          <div className={styles.headingActions}>
            {canEditCampus && (
              <button className={styles.campusBtn} onClick={() => setCampusOpen(true)}>
                <FiMapPin /> Campus Location
              </button>
            )}
            {canView && (
              <button className={styles.exportBtn} onClick={getExcel}>
                Export <MdOutlineFileDownload />
              </button>
            )}
          </div>
        </div>
        <div className={styles.attendanceright}>
          <div className={styles.attendancerightdiv}>
            <div className={styles.selectWrapper}>
              <FormControl
                variant="outlined"
                size="small"
                sx={{
                  minWidth: 150,
                  backgroundColor: "#fff",
                  borderRadius: "10px",
                  border: "1px solid #e5e7eb",
                }}
              >
                <Select
                  value={status}
                  onChange={statusChange}
                  displayEmpty
                  IconComponent={KeyboardArrowDownIcon}
                  sx={{
                    "& .MuiOutlinedInput-notchedOutline": {
                      border: "none",
                    },
                    fontSize: "14px",
                    fontFamily: "inherit",
                    color: "#374151",
                    padding: "4px 10px",
                    height: "42px",
                    border: "none",
                  }}
                >
                  <MenuItem value={"all"}>All Status</MenuItem>
                  <MenuItem value={false}>Present</MenuItem>
                  <MenuItem value={true}>Absent</MenuItem>
                  <MenuItem value={"noLeave"}>Not Checked In</MenuItem>
                  <MenuItem value={"flagged"}>Laptop Flagged</MenuItem>
                </Select>
              </FormControl>
            </div>
            <div className={styles.selectWrapper}>
              <FormControl
                variant="outlined"
                size="small"
                sx={{
                  minWidth: 150,
                  backgroundColor: "#fff",
                  borderRadius: "10px",
                  border: "1px solid #e5e7eb",
                }}
              >
                <Select
                  value={batchId}
                  onChange={handleBatchChange}
                  displayEmpty
                  IconComponent={KeyboardArrowDownIcon}
                  sx={{
                    "& .MuiOutlinedInput-notchedOutline": {
                      border: "none",
                    },
                    fontSize: "14px",
                    fontFamily: "inherit",
                    color: "#374151",
                    padding: "4px 10px",
                    height: "42px",
                    border: "none",
                  }}
                >
                  <MenuItem value="">All Batches</MenuItem>
                  {batches.map((item, index) => (
                    <MenuItem value={item._id} key={index}>
                      {item.batchName}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </div>
            <div className={styles.selectWrapper}>
              <FormControl
                variant="outlined"
                size="small"
                sx={{
                  minWidth: 150,
                  backgroundColor: "#fff",
                  borderRadius: "10px",
                  border: "1px solid #e5e7eb",
                }}
              >
                <Select
                  value={courseId}
                  onChange={handlecourseChange}
                  displayEmpty
                  IconComponent={KeyboardArrowDownIcon}
                  sx={{
                    "& .MuiOutlinedInput-notchedOutline": {
                      border: "none",
                    },
                    fontSize: "14px",
                    fontFamily: "inherit",
                    color: "#374151",
                    padding: "4px 10px",
                    height: "42px",
                    border: "none",
                  }}
                  disabled={!batchId}
                >
                  <MenuItem value="">All Courses</MenuItem>
                  {courseOptions.map((item, index) => {
                    return (
                      <MenuItem value={item.courseId} key={index}>
                        {item.courseName}
                      </MenuItem>
                    );
                  })}
                </Select>
              </FormControl>
            </div>

            <div className={styles.dateWrapper}>
              <LocalizationProvider dateAdapter={AdapterDayjs}>
                <DatePicker
                  value={date ? dayjs(date, "YYYY-MM-DD") : null} // keep ISO date format for binding
                  onChange={(newValue) => {
                    if (newValue) {
                      const formatted = dayjs(newValue).format("YYYY-MM-DD"); // match <input type="date">
                      setDate(formatted);
                    } else {
                      setDate("");
                    }
                  }}
                  maxDate={dayjs()}
                  format="DD/MM/YYYY"
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      placeholder: "DD/MM/YYYY",
                      onClick: () => setOpen(true),
                      error: Boolean(Error?.DateofBrith),
                      sx: {
                        "& .MuiPickersOutlinedInput-root": {
                          height: "42px",
                          outline: "none",
                          backgroundColor: "#fff",
                          borderRadius: "10px",
                        },
                        "& fieldset": {
                          border: "1px solid #e5e7eb",
                        },
                        "&:hover fieldset": {
                          border: "1px solid #123d84",
                          outline: "none",
                        },
                        "& .MuiPickersOutlinedInput-root.Mui-focused .MuiPickersOutlinedInput-notchedOutline":
                          {
                            border: "1px solid #123d84",
                          },
                      },
                    },
                  }}
                />
              </LocalizationProvider>
            </div>
            <div className={styles.searchWrapper}>
              <TextField
                variant="outlined"
                size="small"
                placeholder="Search here"
                value={searchText}
                onChange={handleSearchChange}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <BiSearchAlt style={{ fontSize: 18, color: "#6b7280" }} />
                    </InputAdornment>
                  ),
                  endAdornment: searchText && (
                    <InputAdornment position="end">
                      <IconButton onClick={handleClearSearch} edge="end">
                        <CloseIcon style={{ fontSize: 18 }} />
                      </IconButton>
                    </InputAdornment>
                  ),
                  style: {
                    backgroundColor: "#fff",
                    borderRadius: "10px",
                    height: "42px",
                    fontSize: "14px",
                    padding: "4px 10px",
                    border: "1px solid #e5e7eb",
                    fontFamily: "inherit",
                  },
                  notched: false,
                }}
                sx={{
                  "& .MuiOutlinedInput-notchedOutline": {
                    border: "none",
                  },
                  width: "100%",
                }}
              />
            </div>
            <div>
              {(status?.toString().trim() ||
                courseId?.toString().trim() ||
                batchId?.toString().trim() ||
                date ||
                searchText) && (
                <button className={styles.clear} onClick={handlefilterSearch}>
                  <IoClose />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
      {canEditCampus && campus && !campus.configured && (
        <div className={styles.campusWarning}>
          <FiAlertTriangle />
          <span>
            Campus location is not set, so students can check in from anywhere.{" "}
            <button type="button" onClick={() => setCampusOpen(true)}>
              Set it now
            </button>
          </span>
        </div>
      )}
      {canEditCampus && (
        <CampusSettingsDialog
          open={campusOpen}
          onClose={() => setCampusOpen(false)}
          campus={campus}
          onSaved={(saved) => saved && setCampus(saved)}
        />
      )}
      {rateLoading ? (
        <div className={styles.statGrid}>
          {[0, 1, 2, 3, 4].map((i) => (
            <div className={styles.statCard} key={i}>
              <Skeleton variant="rounded" width={46} height={46} />
              <div className={styles.statText}>
                <Skeleton variant="text" width={110} height={18} />
                <Skeleton variant="text" width={60} height={34} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        rate && (
          <div className={styles.statGrid}>
            {[
              {
                tone: "blue",
                icon: <GroupsOutlinedIcon sx={{ fontSize: 22 }} />,
                label: "Total Students",
                value: rate.studentCount,
              },
              {
                tone: "green",
                icon: <TrendingUpOutlinedIcon sx={{ fontSize: 22 }} />,
                label: "Attendance Rate",
                value: rate.attendanceRate,
              },
              {
                tone: "red",
                icon: <PersonOffOutlinedIcon sx={{ fontSize: 22 }} />,
                label: "Absent",
                value: rate.absentCount,
              },
              {
                tone: "amber",
                icon: <AccessTimeOutlinedIcon sx={{ fontSize: 22 }} />,
                label: "Not Checked In",
                value: rate.notCheckedInCount,
              },
            ].map((s) => (
              <div className={styles.statCard} data-tone={s.tone} key={s.label}>
                <span className={styles.statIcon}>{s.icon}</span>
                <div className={styles.statText}>
                  <span className={styles.statLabel}>{s.label}</span>
                  <span className={styles.statValue}>{s.value ?? 0}</span>
                </div>
              </div>
            ))}
            <div className={styles.statCard} data-tone="purple">
              <span className={styles.statIcon}>
                <EventBusyOutlinedIcon sx={{ fontSize: 22 }} />
              </span>
              <div className={styles.statText}>
                <span className={styles.statLabel}>Leave Requests</span>
                <span className={styles.statValue}>
                  {rate.leaveRequestCount ?? 0}
                </span>
              </div>
              {canViewLeaveRequests && (
                <button
                  type="button"
                  className={styles.statLinkBtn}
                  title="Open leave requests"
                  aria-label="Open leave requests"
                  onClick={() => handleClick(date, courseId, batchId, searchText)}
                >
                  <FaArrowRight />
                </button>
              )}
            </div>
          </div>
        )
      )}

      <div className={styles.attendancebottom}>
        <table className={`${styles.table} ${styles.attTable}`}>
          <thead>
            <tr>
              <th>Student</th>
              <th>Course</th>
              <th>Check-in</th>
              <th>Location Check</th>
              <th>Break</th>
              <th>Check-out</th>
              <th>Remarks</th>
            </tr>
          </thead>
          {loading ? (
            <tbody>
              <tr>
                <td
                  colSpan="7"
                  className="text-center py-20 text-lg text-gray-500 font-semibold"
                  style={{ border: "none" }}
                >
                  <Loader />
                </td>
              </tr>
            </tbody>
          ) : (
            <tbody>
              {Array.isArray(list) && list.length > 0 ? (
                list.map((item) => {
                  const onLeave = !!item?.onLeave;
                  const breakOut = item.breakTime?.[0];
                  const breakIn = item.breakTime?.[1];
                  return (
                    <tr key={item._id} className={onLeave ? styles.leaveRow : ""}>
                      <td>
                        <div className={styles.stackCell}>
                          <span className={styles.cellPrimary}>
                            {item.userDetails?.name || item.name}
                          </span>
                          <span className={styles.cellSecondary}>
                            {[
                              item.userDetails?.studentId || item.studentId,
                              item.userDetails?.mobileNo || item.mobileNo,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </div>
                      </td>
                      <td className={styles.courseCell}>
                        {item.courseDetails?.courseName || "-"}
                      </td>
                      <td className={styles.nowrap}>
                        {onLeave ? (
                          <span className={`${styles.tag} ${styles.tagRed}`}>
                            On Leave
                          </span>
                        ) : item?.notCheckedIn ? (
                          <span className={`${styles.tag} ${styles.tagAmber}`}>
                            Not Checked In
                          </span>
                        ) : item.inTime ? (
                          <span className={styles.timeIn}>
                            {formatTime(item.inTime)}
                          </span>
                        ) : (
                          <span className={styles.timeEmpty}>--:--</span>
                        )}
                      </td>
                      <td>
                        {onLeave ? (
                          <span className={styles.timeEmpty}>—</span>
                        ) : (
                          <CheckInVerification item={item} formatTime={formatTime} />
                        )}
                      </td>
                      <td className={styles.nowrap}>
                        {onLeave || (!breakOut && !breakIn) ? (
                          <span className={styles.timeEmpty}>—</span>
                        ) : (
                          <span className={styles.breakRange}>
                            <span>{breakOut ? formatTime(breakOut) : "--:--"}</span>
                            <span className={styles.breakArrow}>→</span>
                            <span>{breakIn ? formatTime(breakIn) : "--:--"}</span>
                          </span>
                        )}
                      </td>
                      <td className={styles.nowrap}>
                        {onLeave ? (
                          <span className={styles.timeEmpty}>—</span>
                        ) : item.outTime ? (
                          <span className={styles.timeOut}>
                            {formatTime(item.outTime)}
                          </span>
                        ) : (
                          <span className={styles.timeEmpty}>--:--</span>
                        )}
                      </td>
                      <td className={styles.remarksCell}>
                        {item.remarks || <span className={styles.timeEmpty}>—</span>}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan="7"
                    className="text-center py-20 text-lg text-gray-500 font-semibold "
                    style={{ border: "none" }}
                  >
                    <img
                      src={nodata}
                      alt=""
                      width={"200px"}
                      height={"200px"}
                      className="m-auto"
                    />
                    <p className="text-center text-gray-500">No Data Found</p>
                  </td>
                </tr>
              )}
            </tbody>
          )}
        </table>
      </div>

      <div className="flex flex-wrap justify-between items-center gap-3 w-full mt-4">
        {totalpages > 0 && (
          <ThemeProvider theme={theme}>
            <div className="flex justify-end">
              <Pagination
                count={totalpages}
                page={offset}
                onChange={handlePageChange}
                showFirstButton
                showLastButton
                sx={{ display: "flex", justifyContent: "flex-end" }}
              />
            </div>
          </ThemeProvider>
        )}
        {totalpages > 0 && (
          <div className="flex justify-between items-center">
            <p className="text-gray-500 text-sm">
              Showing {startIndex} – {endIndex} of {totallist} students
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Attandance;
