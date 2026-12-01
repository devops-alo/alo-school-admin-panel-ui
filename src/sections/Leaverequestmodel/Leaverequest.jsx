import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import styles from "./LeaveRequest.module.css";
import { BiSearchAlt } from "react-icons/bi";
import { FormControl, InputLabel, MenuItem, Select, IconButton } from '@mui/material';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import CloseIcon from '@mui/icons-material/Close';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs from 'dayjs';
import { getCourseBatch, getLeaveRequest, getLeaveRequestById, updateLeaveRequest } from '../../api/Serviceapi';
import Pagination from '@mui/material/Pagination';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import Modal from 'react-modal';
import { MdClose } from "react-icons/md";
import { IoMdArrowRoundBack } from "react-icons/io";
import nodata from '../../assets/nodata.jpg'
import Loader from '../../component/loader/Loader';
import { useLocation } from 'react-router-dom';
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEye } from "@fortawesome/free-solid-svg-icons";
import { IoClose } from "react-icons/io5";
import { toast, ToastContainer } from 'react-toastify';
import { FaEye, FaCheck } from "react-icons/fa";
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


const LeaveRequest = () => {
  const useQuery = () => new URLSearchParams(useLocation().search);
  const canView = hasActionAccess("/attendence/leaverequest", "view");
  const canEdit = hasActionAccess("/attendence/leaverequest", "edit");
  const query = useQuery();

  const dates = query.get("date");
  const courseIds = query.get("courseId");
  const batchIds = query.get("batchId");
  const searchTexts = query.get("search");

  // batchId/searchText are seeded straight from the URL on first render
  // (instead of via a follow-up effect) so the very first fetch already
  // uses them. Seeding via an effect meant an initial unfiltered fetch
  // fired before the URL value landed, and if that slower unfiltered
  // response resolved after the filtered one, it clobbered the filtered
  // list with results from every batch.
  const [searchText, setSearchText] = useState(() => searchTexts || '');
  const [date, setDate] = useState('')
  const [open, setOpen] = useState(false)
  const [list, setList] = useState([])
  const [limit, setlimit] = useState(10);
  const [totallist, settotal] = useState(0);
  const [totalpages, setpage] = useState(0);
  const [offset, setoffset] = useState(1);
  // Defaults to "Created" (pending) so the page opens on requests awaiting
  // action rather than the full history; "Clear filters" still resets this
  // to '' (all statuses) since that's an explicit user choice.
  const [status, setStatus] = useState('Created')
  const [update, setUpdate] = useState(false)
  const [data, setData] = useState([])
  const [updatestatus, setUpdatestatus] = useState('')
  const [loading, setLoading] = useState(false)
  const adminId = localStorage.getItem('userId')
  const [reason, setReason] = useState('')
  const [batches, setBatches] = useState([])
  const [courseOptions, setCourseOptions] = useState([])
  const [batchId, setBatchId] = useState(() => batchIds || '')
  const [courseId, setCourseId] = useState('')
  const [leaveType, setLeaveType] = useState('')

  // Calculate visible range
  const startIndex = (offset - 1) * limit + 1;
  const endIndex = Math.min(offset * limit, totallist);

  useEffect(() => {
    const totalPages = Math.ceil(totallist / limit);
    setpage(totalPages);
  }, [totallist, limit]);

  const handlePageChange = (event, value) => {
    setList([]);
    if (value === offset) {

      getleavelist()
    } else {
      setoffset(value);
    }
  };

  // useEffect(() => {
  //   if (dates) setDate(dates);
  // }, [dates]);

  // courseId is applied once the selected batch's course options are known
  // (see the batchId/batches effect below) — it depends on batchId now.
  // Kept as a fallback for URL changes after mount (the initial value is
  // already seeded above, so this is a no-op on first render).
  useEffect(() => {
    if (batchIds) setBatchId(batchIds);
  }, [batchIds]);

  useEffect(() => {
    if (searchTexts) setSearchText(searchTexts);
  }, [searchTexts]);

  const handleSearchChange = (e) => {
    setoffset(1)
    setSearchText(e.target.value);

    setList([])

  };


  const handleClearSearch = () => {
    setList([])
    setSearchText('');
    setoffset(1);
  };

  useEffect(() => {
    if (!canView) return;
    // if (!date) return;
    getleavelist()
  }, [offset, date, status, searchText, courseId, batchId, leaveType])

  let getleavelist = async () => {
    setLoading(true)
    try {
      let res = await getLeaveRequest(limit, offset - 1, date, status, searchText, courseId, batchId, leaveType)
      setList(res.data?.data?.result)
      settotal(res.data?.data?.totalCount)

    } catch (err) {
      console.log(err)
    } finally {
      setLoading(false)
    }
  }

  const handleStatusChange = (e) => {
    setStatus(e.target.value)
    setoffset(1)
    setList([])
  }

  const handleLeaveChange = (e) => {
    setLeaveType(e.target.value)
    setoffset(1)
    setList([])
  }
  const handlegetbyClick = async (id) => {
    setUpdate(true)
    try {
      let res = await getLeaveRequestById(id)
      setData(res.data?.data?.result[0])
    } catch (err) {
      console.log(err)
    }

  }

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

  useEffect(() => {
    fetchBatches()
  }, []);

  // Batch drives the filter now — a batch's own `courses` array supplies
  // the course dropdown's options, so no separate per-batch fetch is needed.
  // Defaults to "All" batches - unlike other pages, this one doesn't
  // pre-select the primary batch, since leave requests should be visible
  // across every batch by default.
  let fetchBatches = async () => {
    try {
      const res = await getCourseBatch();
      const list = Array.isArray(res?.data?.data) ? res.data.data : [];
      setBatches(list);
    } catch (error) {
      console.error("error", error.response?.data || error);
    }
  };

  // Re-derive course options whenever batchId or the batch list changes
  // (covers the batchId arriving from the URL before batches finish
  // loading), apply courseId from the URL if it belongs to this batch, and
  // drop courseId if it no longer belongs to the selected batch.
  useEffect(() => {
    if (!batchId) {
      setCourseOptions([]);
      return;
    }
    const selectedBatch = batches.find((b) => b._id === batchId);
    const options = selectedBatch?.courses || [];
    setCourseOptions(options);
    if (courseIds && options.some((c) => c.courseId === courseIds)) {
      setCourseId(courseIds);
    } else if (courseId && !options.some((c) => c.courseId === courseId)) {
      setCourseId('');
    }
  }, [batchId, batches]);

  const [reasonerror, setReasonerror] = useState('')

  // const validation = () => {
  //   if (reason.trim() === '') {
  //     setReasonerror('Reason is required');
  //     return false;
  //   }
  //   setReasonerror('');
  //   return true;
  // };

  // Which status is currently being submitted ('Rejected' | 'Approved' |
  // null) - not a plain boolean, so only the button that was actually
  // clicked shows its loading label instead of both at once.
  const [loadingStatus, setLoadingStatus] = useState(null)
  const [loadingId, setLoadingId] = useState(null)
  const idloading = loadingStatus !== null

  const handleUpdateClick = async (id, status, adminId, reason) => {
    if (!canEdit) {
      toast.error("You don't have permission to perform this action");
      return;
    }

    // if (!validation()) {
    //   return;
    // }

    setLoadingStatus(status);
    setLoadingId(id);

    try {
      let res = await updateLeaveRequest(id, status, adminId, reason);

      setUpdatestatus(status);
      setUpdate(false);
      getleavelist();
      setReason("");

      if (status === "Rejected") {
        toast.error("Leave Rejected");
      } else if (status === "Approved") {
        toast.success("Leave Approved");
      }
    } catch (err) {
      console.log(err);
      toast.error(err?.response?.data?.message);
    } finally {
      setLoadingStatus(null);
      setLoadingId(null);
    }
  };
  // Pending Accept/Reject awaiting confirmation:
  // { id, status: 'Approved' | 'Rejected', reason, name } | null
  const [confirmAction, setConfirmAction] = useState(null)

  const requestConfirm = (id, status, reason, name) => {
    if (!canEdit) {
      toast.error("You don't have permission to perform this action");
      return;
    }
    setConfirmAction({ id, status, reason, name });
  };

  const handleConfirm = async () => {
    if (!confirmAction) return;
    const { id, status, reason } = confirmAction;
    await handleUpdateClick(id, status, adminId, reason);
    setConfirmAction(null);
  };

  // "2026-12-07T00:00:00Z" -> "07 Dec 2026"
  const formatPrettyDate = (value) => {
    if (!value) return "";
    const d = new Date(value);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  };

  const LEAVE_TYPE_LABELS = {
    permission: "Permission",
    earlypermission: "Early Permission",
    other: "Others",
  };
  const formatLeaveType = (type) => {
    if (!type) return "-";
    return LEAVE_TYPE_LABELS[type.toLowerCase()] || type.charAt(0).toUpperCase() + type.slice(1);
  };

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



  const formatTimehours = (decimalHours) => {
    if (!decimalHours) return "0 mins"; // handle null/undefined/0 safely

    const totalMinutes = Math.round(decimalHours * 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    let parts = [];

    if (hours > 0) {
      parts.push(`${hours} ${hours === 1 ? "hour" : "hours"}`);
    }
    if (minutes > 0) {
      parts.push(`${minutes} ${minutes === 1 ? "min" : "mins"}`);
    }

    return parts.join(" ") || "0 mins";
  };


  const handlefilterSearch = () => {
    setStatus('');
    setCourseId('');
    setBatchId('');
    setCourseOptions([]);
    setLeaveType('');
    setSearchText('');
    setDate('')
  }

  const [resonModel, setReasonModel] = useState(false)
const [leaveReson,setLeaveReason]= useState('')
  const handleReasonModel = async(id) => {
    setReasonModel(true)
    try {
      let res = await getLeaveRequestById(id)
      // setData(res.data?.data?.result[0])
      setLeaveReason(res?.data?.data?.result[0]?.discription)
    } catch (err) {
      console.log(err)
    }

  }
  if (!canView) {
    return <div>You don't have permission to view leave requests.</div>;
  }
  return (
    <>
      {/* Portaled straight to <body>, sibling to react-modal's own portal -
          Header's .aloschool wrapper is position:fixed, which (per spec)
          creates a stacking context for everything inside it. A container
          rendered in the normal component tree gets trapped in that
          context, so no z-index on it can ever out-rank a react-modal
          dialog (which portals to document.body and paints later/on top
          regardless). Portaling here is what actually escapes that. */}
      {createPortal(<ToastContainer />, document.body)}
      <div className={styles.container}>
        <div className={styles.attendance_container}>
          <div className={styles.header_container}>
            <div className={styles.header_container1}>
              <button
                type="button"
                className={styles.backBtn}
                aria-label="Go back"
                onClick={() => window.history.back()}
              >
                <IoMdArrowRoundBack />
              </button>
              <div>
                <h3 className={styles.attendance_h3}>Leave Request</h3>
                <p className={styles.pageSubtitle}>
                  Review and respond to student leave &amp; permission requests
                  {totallist > 0 && <span className={styles.countBadge}>{totallist}</span>}
                </p>
              </div>
            </div>
              <div className={styles.dateWrapper}>
                <LocalizationProvider dateAdapter={AdapterDayjs}>
                  <DatePicker
                    value={date ? dayjs(date, "YYYY-MM-DD") : null}
                    onChange={(newValue) => {
                      if (newValue) {
                        const formatted = dayjs(newValue).format("YYYY-MM-DD");
                        setDate(formatted);
                      } else {
                        setDate("");
                      }
                    }}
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
                            width: "100%",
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
            <div className={styles.header_container2}>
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
                    value={leaveType}
                    onChange={handleLeaveChange}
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
                    <MenuItem value="">All Leave Types</MenuItem>
                    <MenuItem value="Casual">Casual</MenuItem>
                    <MenuItem value="Sick">Sick</MenuItem>
                    <MenuItem value="permission">Permission</MenuItem>
                    <MenuItem value="earlyPermission">
                      Early Permission
                    </MenuItem>
                    <MenuItem value="other">Others</MenuItem>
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
              <div className={styles.dropdown}>
                <div className={styles.dropdownWrapper}>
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
                        onChange={handleStatusChange}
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
                        <MenuItem value="">All Status</MenuItem>
                        <MenuItem value="Created">Created</MenuItem>
                        <MenuItem value="Approved">Approved</MenuItem>
                        <MenuItem value="Rejected">Rejected</MenuItem>
                      </Select>
                    </FormControl>
                  </div>
                </div>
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
                        <BiSearchAlt
                          style={{ fontSize: 18, color: "#6b7280" }}
                        />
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
                  leaveType?.toString().trim() ||
                  searchText ||
                  date) && (
                  <button className={styles.clear} onClick={handlefilterSearch}>
                    <IoClose />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div>
          <div className={styles.table_container}>
            <table className={styles.table}>
              <thead>
                <tr className={styles.tr}>
                  <th>Student</th>
                  <th>Batch &amp; Course</th>
                  <th>Leave Type</th>
                  <th>Period</th>
                  <th>Submitted</th>
                  <th>Status</th>
                  <th className={styles.thAction}>Action</th>
                </tr>
              </thead>
              {loading ? (
                <tbody>
                  <tr>
                    <td
                      colSpan="7"
                      className="text-center py-20 text-lg text-gray-500 font-semibold border-0"
                    >
                      <Loader />
                    </td>
                  </tr>
                </tbody>
              ) : (
                <tbody>
                  {Array.isArray(list) && list.length > 0 ? (
                    list.map((item) => {
                      const isPerm = item?.isPermission || item?.isEarlyPermission;
                      const from = formatPrettyDate(item?.fromDate);
                      const to = formatPrettyDate(item?.toDate);
                      return (
                      <tr key={item._id} className={styles.trtd}>
                        <td>
                          <div className={styles.profileCell}>
                            <div className={styles.profileInfo}>
                              <span
                                className={styles.profileName}
                                style={{ textTransform: "capitalize" }}
                              >
                                {item?.userDetails?.name}
                              </span>
                              <span className={styles.profileMeta}>
                                {item?.userDetails?.studentId}
                                {item?.userDetails?.mobileNo && (
                                  <> · {item.userDetails.mobileNo}</>
                                )}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td style={{ textTransform: "capitalize" }}>
                          <div className={styles.stackCell}>
                            <span className={styles.stackPrimary}>
                              {item?.batchDetails?.batchName || "-"}
                            </span>
                            <span className={styles.stackSecondary}>
                              {item?.courseDetails?.courseName || "-"}
                            </span>
                          </div>
                        </td>
                        <td>
                          <div className={styles.stackCell}>
                            <span
                              className={styles.typeChip}
                              data-type={(item?.leaveType || "").toLowerCase()}
                            >
                              {formatLeaveType(item?.leaveType)}
                            </span>
                            <span className={styles.stackSecondary}>
                              {isPerm
                                ? formatTimehours(item?.permissionTime)
                                : `${item?.noOfDays} ${item?.noOfDays > 1 ? "days" : "day"}`}
                            </span>
                          </div>
                        </td>
                        <td className={styles.nowrap}>
                          {isPerm ? (
                            <div className={styles.stackCell}>
                              <span className={styles.stackPrimary}>
                                {formatPrettyDate(item?.startTime) || from}
                              </span>
                              <span className={styles.stackSecondary}>
                                {formatTime(item?.startTime)} – {formatTime(item?.endTime)}
                              </span>
                            </div>
                          ) : from === to || !to ? (
                            <span className={styles.stackPrimary}>{from || "-"}</span>
                          ) : (
                            <div className={styles.stackCell}>
                              <span className={styles.stackPrimary}>{from}</span>
                              <span className={styles.stackSecondary}>to {to}</span>
                            </div>
                          )}
                        </td>
                        <td className={`${styles.nowrap} ${styles.mutedCell}`}>
                          {formatPrettyDate(item?.createdAt) || "-"}
                        </td>
                        <td>
                          <span
                            className={styles.statusPill}
                            data-status={(item?.status || "").toLowerCase()}
                          >
                            {item?.status === "Created" ? "Pending" : item?.status}
                          </span>
                        </td>

                        <td>
                          <div className={styles.rowActions}>
                            <button
                              type="button"
                              className={styles.iconAction}
                              title="View details"
                              aria-label="View details"
                              onClick={() =>
                                item?.status === "Created"
                                  ? handlegetbyClick(item?._id)
                                  : handleReasonModel(item?._id)
                              }
                            >
                              <FaEye />
                            </button>
                            {item?.status === "Created" && canEdit && (
                              <>
                                <button
                                  type="button"
                                  className={styles.rowReject}
                                  disabled={idloading}
                                  onClick={() =>
                                    requestConfirm(item._id, "Rejected", "", item?.userDetails?.name)
                                  }
                                >
                                  <IoClose />
                                  {loadingId === item._id && loadingStatus === "Rejected"
                                    ? "Rejecting..."
                                    : "Reject"}
                                </button>
                                <button
                                  type="button"
                                  className={styles.rowAccept}
                                  disabled={idloading}
                                  onClick={() =>
                                    requestConfirm(item._id, "Approved", "", item?.userDetails?.name)
                                  }
                                >
                                  <FaCheck />
                                  {loadingId === item._id && loadingStatus === "Approved"
                                    ? "Accepting..."
                                    : "Accept"}
                                </button>
                              </>
                            )}
                          </div>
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
                        <p className="text-center ">No Data Found</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              )}
            </table>
          </div>
        </div>

        <div className="flex flex-wrap justify-between items-center gap-3 w-full mt-4">
          {totalpages > 0 && (
            <ThemeProvider theme={theme}>
              <div>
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

      <Modal
        isOpen={update}
        onRequestClose={() => {
          if (!idloading && !confirmAction) {
            setUpdate(false);
            setData({});
            setReason("");
          }
        }}
        contentLabel="Leave request details"
        style={{
          overlay: {
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(21, 21, 21, 0.6)",
            zIndex: 1000,
          },
          content: {
            position: "fixed",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            padding: 0,
            backgroundColor: "#fff",
            borderRadius: "14px",
            width: "max-content",
            height: "max-content",
            maxHeight: "90vh",
            overflow: "hidden",
            boxShadow: "0 12px 32px rgba(15, 27, 51, 0.25)",
            border: "none",
            zIndex: 1001,
          },
        }}
      >
        {(() => {
          const isPerm = data?.isPermission || data?.isEarlyPermission;
          const from = formatPrettyDate(data?.fromDate);
          const to = formatPrettyDate(data?.toDate);
          const closeDetail = () => {
            setUpdate(false);
            setData({});
            setReason("");
            setReasonerror("");
          };
          return (
            <div className={styles.leavereq}>
              <div className={styles.reqhead}>
                <div className={styles.reqheadTitle}>
                  <p>Leave Request</p>
                  {data?.status && (
                    <span
                      className={styles.statusPill}
                      data-status={(data.status || "").toLowerCase()}
                    >
                      {data.status === "Created" ? "Pending" : data.status}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  className={styles.modalClose}
                  aria-label="Close"
                  onClick={closeDetail}
                >
                  <MdClose />
                </button>
              </div>

              <div className={styles.div}>
                <div className={styles.studentStrip}>
                  <div className={styles.profileInfo}>
                    <span
                      className={styles.studentStripName}
                      style={{ textTransform: "capitalize" }}
                    >
                      {data?.userDetails?.name || "-"}
                    </span>
                    <span className={styles.profileMeta}>
                      {[data?.userDetails?.studentId, data?.userDetails?.mobileNo]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </div>
                  {data?.leaveType && (
                    <span
                      className={styles.typeChip}
                      data-type={(data.leaveType || "").toLowerCase()}
                    >
                      {formatLeaveType(data.leaveType)}
                    </span>
                  )}
                </div>

                <div className={styles.infoGrid}>
                  <div className={styles.infoTile}>
                    <span className={styles.infoLabel}>Duration</span>
                    <span className={styles.infoValue}>
                      {isPerm
                        ? formatTimehours(data?.permissionTime)
                        : data?.noOfDays
                          ? `${data.noOfDays} ${data.noOfDays > 1 ? "days" : "day"}`
                          : "-"}
                    </span>
                  </div>
                  <div className={styles.infoTile}>
                    <span className={styles.infoLabel}>From</span>
                    <span className={styles.infoValue}>
                      {isPerm ? formatTime(data?.startTime) : from || "-"}
                    </span>
                  </div>
                  <div className={styles.infoTile}>
                    <span className={styles.infoLabel}>To</span>
                    <span className={styles.infoValue}>
                      {isPerm ? formatTime(data?.endTime) : to || "-"}
                    </span>
                  </div>
                </div>

                <div className={styles.field}>
                  <span className={styles.infoLabel}>Description</span>
                  <div className={styles.descBox}>
                    {data?.discription || "No description provided."}
                  </div>
                </div>

                {canEdit && (
                  <div className={styles.field}>
                    <label className={styles.infoLabel} htmlFor="leave-reason">
                      Remarks <span className={styles.optional}>(optional)</span>
                    </label>
                    <textarea
                      id="leave-reason"
                      placeholder="Add a note for the student..."
                      className={styles.description2}
                      value={reason}
                      onChange={(e) => {
                        setReason(e.target.value);
                        setReasonerror("");
                      }}
                    ></textarea>
                  </div>
                )}
              </div>

              {canEdit && (
                <div className={styles.gridsss}>
                  <button
                    type="button"
                    className={`${styles.rowReject} ${styles.modalBtn}`}
                    onClick={() =>
                      requestConfirm(data?._id, "Rejected", reason, data?.userDetails?.name)
                    }
                    disabled={idloading}
                  >
                    <IoClose />
                    {loadingStatus === "Rejected" ? "Rejecting..." : "Reject"}
                  </button>
                  <button
                    type="button"
                    className={`${styles.rowAccept} ${styles.modalBtn}`}
                    onClick={() =>
                      requestConfirm(data?._id, "Approved", reason, data?.userDetails?.name)
                    }
                    disabled={idloading}
                  >
                    <FaCheck />
                    {loadingStatus === "Approved" ? "Accepting..." : "Accept"}
                  </button>
                </div>
              )}
            </div>
          );
        })()}
      </Modal>
      <Modal
        isOpen={resonModel}
        onRequestClose={() => {
          (setReasonModel(false), setLeaveReason(""));
        }}
        contentLabel="Delete Student"
        style={{
          overlay: {
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(21, 21, 21, 0.6)",
            zIndex: 1000,
          },
          content: {
            position: "fixed",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            padding: "25px",
            backgroundColor: "#fff",
            borderRadius: "12px",
            width: "min(500px, 92vw)",
            height: "max-content",
            maxHeight: "90vh",
            overflow: "auto",
            boxShadow: "0 12px 32px rgba(15, 27, 51, 0.25)",
            border: "none",
            zIndex: 1001,
          },
        }}
      >
        <div className={styles.reasonHeader}>
          <p
            className="font-[600] text-[18px]"
            style={{ color: "#123d84", margin: 0 }}
          >
            Reason
          </p>
          <MdClose
            className={styles.closeIcon}
            onClick={() => {
              (setReasonModel(false), setLeaveReason(""));
            }}
          />
        </div>
        <p
          className="mt-[18px] text-center text-[#374151]"
          style={{ textTransform: "capitalize" }}
        >
          {leaveReson}
        </p>
      </Modal>
      <Modal
        isOpen={!!confirmAction}
        onRequestClose={() => {
          if (!idloading) setConfirmAction(null);
        }}
        contentLabel="Confirm leave action"
        style={{
          overlay: {
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(21, 21, 21, 0.6)",
            zIndex: 1100,
          },
          content: {
            position: "fixed",
            top: "50%",
            left: "50%",
            right: "auto",
            bottom: "auto",
            transform: "translate(-50%, -50%)",
            padding: 0,
            backgroundColor: "#fff",
            borderRadius: "14px",
            width: "min(420px, 92vw)",
            overflow: "hidden",
            boxShadow: "0 12px 32px rgba(15, 27, 51, 0.25)",
            border: "none",
            zIndex: 1101,
          },
        }}
      >
        {confirmAction && (
          <div className={styles.confirmBox}>
            <div
              className={styles.confirmIcon}
              data-type={confirmAction.status === "Approved" ? "accept" : "reject"}
            >
              {confirmAction.status === "Approved" ? <FaCheck /> : <IoClose />}
            </div>
            <p className={styles.confirmTitle}>
              {confirmAction.status === "Approved"
                ? "Accept Leave Request?"
                : "Reject Leave Request?"}
            </p>
            <p className={styles.confirmText}>
              Are you sure you want to{" "}
              {confirmAction.status === "Approved" ? "accept" : "reject"} the leave
              request
              {confirmAction.name ? (
                <>
                  {" "}of <strong style={{ textTransform: "capitalize" }}>{confirmAction.name}</strong>
                </>
              ) : null}
              ?
            </p>
            <div className={styles.confirmActions}>
              <button
                type="button"
                className={styles.confirmCancel}
                disabled={idloading}
                onClick={() => setConfirmAction(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={
                  confirmAction.status === "Approved"
                    ? styles.confirmAccept
                    : styles.confirmReject
                }
                disabled={idloading}
                onClick={handleConfirm}
              >
                {confirmAction.status === "Approved"
                  ? idloading ? "Accepting..." : "Yes, Accept"
                  : idloading ? "Rejecting..." : "Yes, Reject"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

export default LeaveRequest
