<?php
defined('BASEPATH') or die('');
date_default_timezone_set('Africa/Lagos');

use Embed\Embed;

class Main_model extends CI_Model {
  public function __construct(){
    parent::__construct();
     $this->load->helper('date');
     $this->load->library('session');
       $this->load->database();
  }

function update_download($cv_id){
  $dcv = $this->db->get_where('user_cvs', array('uc_title'=>$cv_id))->row();
  $uc_id = $dcv->uc_id;
  $plan = $dcv->uc_plan;
    $totDownload = $this->db->get_where('user_cv_downloads', array('dl_uc_id'=>$uc_id))->row()->dl_count;
    if($totDownload){
    $newtot = $totDownload+1;
$this->db->update('user_cv_downloads', array('dl_count'=>$newtot), array("dl_id"=>$uc_id));
  } else{
    $this->db->insert('user_cv_downloads', array('dl_count'=>'1', 'dl_uc_id'=>$uc_id));
  }
}

function check_downloads($cv_id){
  $dcv = $this->db->get_where('user_cvs', array('uc_title'=>$cv_id))->row();
  $uc_id = $dcv->uc_id;
  $plan = $dcv->uc_plan;
  $totDownload = $this->db->get_where('user_cv_downloads', array('dl_uc_id'=>$uc_id));
  if($totDownload->row()){
  if ($totDownload->row()->dl_count>5 AND $plan=='FREE'){
    return false;
  } else{
    return true;
  }
  } else{
     $this->db->insert('user_cv_downloads', array('dl_count'=>'1', 'dl_uc_id'=>$uc_id));
  }
}

function cv_details($cv_title){
  $qry = $this->db->get_where('user_cvs', array('uc_title'=>$cv_title))->row();
  if($qry){
    return $qry;
    } else {
    return false;
  }
}

function check_freeplan_cv_id($cv_title){
  // $cvid = $this->cv_details($cv_title)->uc_u_id;
  // $this->db->select_max('uc_id');
  // $max_cv_id = $this->db->get_where('user_cvs', array('uc_u_id'=>$cvid))->row()->uc_id;
  // if(($this->cv_details($cv_title)->uc_id < $max_cv_id) AND ($this->user_details()->user_plan=='FREE')){
  //   return false;
  // } else {
    return true;
  // }
}

 public function pswd_set($email, $psw) {
    $pswd = hash('ripemd128', $psw);
    if($this->db->query('UPDATE users set user_pswd = "'.$pswd.'" WHERE user_email="'.$email.'"')){
      return TRUE;
      } else {
        return FALSE;
      }

  }  

    public function employment_details($email, $psw) {
    $email = $this->session->userdata['demail'];
    $query = $this->db->query("SELECT * FROM users WHERE user_email='$email'");
    if($query){
      return $query->row();
    } else{
      return FALSE;
    }

  } 
public function update_progress($cv_id, $nextUrl){
  $this->db->update('cv_progress', array('cp_url'=>$nextUrl), array('cp_uc_id'=>$cv_id));
}
  public function create_cv_name() {
    $this->load->helper('string');
    $cvname = random_string('alnum', 8).time();
    $uid = $this->user_id();
    $userPlan = $this->user_details()->user_plan;
    if($this->db->query("INSERT INTO user_cvs (uc_u_id, uc_title, uc_plan) VALUES ('$uid', '$cvname', '$userPlan') ")){
      $cv_id = $this->db->get_where('user_cvs', array('uc_u_id'=>$uid, 'uc_title'=>$cvname));
      if($cv_id){ 
        $this->db->insert('cv_progress', array('cp_uc_id'=>$cv_id->row()->uc_id));
        return $cv_id->row()->uc_id;
      } else 
      {return false;}
    } else 
    {return false;}
  }

  public function user_id() {
    $email = $this->session->userdata['demail'];
    $query = $this->db->query("SELECT user_id FROM users WHERE user_email='$email'");
    if($query){
      return $query->row()->user_id;
    } else{
      return FALSE;
    }
    
  }

  public function user_details() {
    $email = $this->session->userdata['demail'];
    $query = $this->db->query("SELECT * FROM users WHERE user_email='$email'");
    if($query){
      return $query->row();
    } else{
      return FALSE;
    }
    
  }
  
  public function reverify() {
   $email = $_SESSION['demail'];
       $this->load->library('email');


    $query = $this->db->query("SELECT * FROM users WHERE user_email='$email'");
    $emailResult = $query->row_array();
    
  $name = $emailResult['user_name'];
  $email = $emailResult['user_email'];
  $code = $emailResult['user_key'];
  $subject = $name.' Verify Your Account on Quick CV ';
  $from_name = 'Timchosen From Quick CV';
          // Get full html:
          $this->email->from('robot@quickcv.online', 'Timchosen From Quick CV');
          $this->email->to($email);
          // $this->email->cc('another@another-example.com');
          // $this->email->bcc('them@their-example.com');

          $this->email->subject($subject);
          $this->email->message($body);
          $this->email->set_mailtype('html');
          $this->email->send();

  }//end functon

  


  public function list_cvs() {
    $u_id = $this->user_id();
    $query = $this->db->query("SELECT * FROM user_cvs WHERE uc_u_id='$u_id'");
    if($query) {
      return $query;
     } 
      else {return false;}
  }

  public function sendmail() {
    $email = $this->input->post('email', true);
    $this->load->helper('string');
    $code = random_string('alnum', 8);
    $data = array('user_key' => $code);
    $where = "user_email  =" .$email;
    $this->db->update('users', $data, $where);
    $this->load->library('email');
  }



   public function get_competitions() {
   $comps = $this->db->query("SELECT competitions.com_id, competitions.com_c_id, competitions.com_name, countries.c_id, countries.c_name FROM competitions, countries WHERE competitions.com_c_id = countries.c_id AND competitions.com_status !='88' Order By competitions.com_id ASC")->result();
    // $this->db->order_by('com_name ASC, com_id ASC');
    // $comps = $this->db->get('competitions')->result();
 // var_dump($comps);
    return $comps; 
   }

   public function verify_code() {
      $this->load->helper('string');
      $this->load->library('email');
      $code = $this->input->post('message', true);
      $drow = $this->db->get_where('users', array('user_key' => $code))->row(); 
      if ($drow) { 
      $user_id = $drow->user_id;
      $key = random_string('alnum', 32);

      $query = $this->db->query('UPDATE users SET user_key="'.$key.'" WHERE user_id="'.$user_id.'"');
      if($query) {
        return true;} 
        else {return false;}
      } 
        else {return false;}
  }


  public function reset_pass($email) {
    $this->load->helper('string');
    $code = random_string('alnum', 8);
    $data = array('user_code' => $code);
    $where = 'user_email  ="'.$email.'"';
    if ($this->db->update('users', $data, $where)){
    $this->load->library('email');
    $name = $this->db->get_where('users', array('user_email' => $email))->row()->user_name;
    $subject = $name.' Recover Your QuickCV Password ';

    $body = <<<DBD
      <!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
      <html>
       <head> 
        <meta charset="UTF-8"> 
        <meta content="width=device-width, initial-scale=1" name="viewport"> 
        <meta content="telephone=no" name="format-detection"> 
        <title>timchosen@gmail.com</title> 
        <!--[if (mso 16)]>
                <style type="text/css">
                a {text-decoration: none;}
                </style>
                <![endif]--> 
        <!--[if gte mso 9]><style>sup { font-size: 100% !important; }</style><![endif]--> 
        <style type="text/css">
      @media only screen and (max-width:600px) {
                  p,
                  ul li,
                  ol li,
                  a {
                      font-size: 16px!important;
                      line-height: 150%!important
                  }
                  h1 {
                      font-size: 30px!important;
                      text-align: center;
                      line-height: 120%!important
                  }
                  h2 {
                      font-size: 26px!important;
                      text-align: center;
                      line-height: 120%!important
                  }
                  h3 {
                      font-size: 20px!important;
                      text-align: center;
                      line-height: 120%!important
                  }
                  .es-menu td a {
                      font-size: 16px!important
                  }
                  .es-header-body p,
                  .es-header-body ul li,
                  .es-header-body ol li,
                  .es-header-body a {
                      font-size: 16px!important
                  }
                  .es-footer-body p,
                  .es-footer-body ul li,
                  .es-footer-body ol li,
                  .es-footer-body a {
                      font-size: 16px!important
                  }
                  .es-infoblock p,
                  .es-infoblock ul li,
                  .es-infoblock ol li,
                  .es-infoblock a {
                      font-size: 12px!important
                  }
                  *[class="gmail-fix"] {
                      display: none!important
                  }
                  .es-m-txt-c {
                      text-align: center!important
                  }
                  .es-m-txt-r {
                      text-align: right!important
                  }
                  .es-m-txt-l {
                      text-align: left!important
                  }
                  .es-m-txt-r img,
                  .es-m-txt-c img,
                  .es-m-txt-l img {
                      display: inline!important
                  }
                  .es-button-border {
                      display: block!important
                  }
                  a.es-button {
                      font-size: 20px!important;
                      display: block!important;
                      border-width: 10px 0px 10px 0px!important
                  }
                  .es-btn-fw {
                      border-width: 10px 0px!important;
                      text-align: center!important
                  }
                  .es-adaptive table,
                  .es-btn-fw,
                  .es-btn-fw-brdr,
                  .es-left,
                  .es-right {
                      width: 100%!important
                  }
                  .es-content table,
                  .es-header table,
                  .es-footer table,
                  .es-content,
                  .es-footer,
                  .es-header {
                      width: 100%!important;
                      max-width: 600px!important
                  }
                  .es-adapt-td {
                      display: block!important;
                      width: 100%!important
                  }
                  .adapt-img {
                      width: 100%!important;
                      height: auto!important
                  }
                  .es-m-p0 {
                      padding: 0px!important
                  }
                  .es-m-p0r {
                      padding-right: 0px!important
                  }
                  .es-m-p0l {
                      padding-left: 0px!important
                  }
                  .es-m-p0t {
                      padding-top: 0px!important
                  }
                  .es-m-p0b {
                      padding-bottom: 0!important
                  }
                  .es-m-p20b {
                      padding-bottom: 20px!important
                  }
                  .es-mobile-hidden,
                  .es-hidden {
                      display: none!important
                  }
                  .es-desk-hidden {
                      display: table-row!important;
                      width: auto!important;
                      overflow: visible!important;
                      float: none!important;
                      max-height: inherit!important;
                      line-height: inherit!important
                  }
                  .es-desk-menu-hidden {
                      display: table-cell!important
                  }
                  table.es-table-not-adapt,
                  .esd-block-html table {
                      width: auto!important
                  }
                  table.es-social td {
                      display: inline-block!important
                  }
                  table.es-social {
                      display: inline-block!important
                  }
              }
              #outlook a {
                  padding: 0;
              }
              .ExternalClass {
                  width: 100%;
              }
              .ExternalClass,
              .ExternalClass p,
              .ExternalClass span,
              .ExternalClass font,
              .ExternalClass td,
              .ExternalClass div {
                  line-height: 100%;
              }
              .es-button {
                  mso-style-priority: 100!important;
                  text-decoration: none!important;
              }
              a[x-apple-data-detectors] {
                  color: inherit!important;
                  text-decoration: none!important;
                  font-size: inherit!important;
                  font-family: inherit!important;
                  font-weight: inherit!important;
                  line-height: inherit!important;
              }
              .es-desk-hidden {
                  display: none;
                  float: left;
                  overflow: hidden;
                  width: 0;
                  max-height: 0;
                  line-height: 0;
                  mso-hide: all;
              }
      </style> 
       </head> 
       <body> 
        <div class="es-wrapper-color" style="background-color:#CCCCCC;"> 
         <!--[if gte mso 9]>
            <v:background xmlns:v="urn:schemas-microsoft-com:vml" fill="t">
              <v:fill type="tile" color="null"></v:fill>
            </v:background>
          <![endif]--> 
         <table class="es-wrapper" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;padding:0;Margin:0;width:100%;height:100%;background-repeat:repeat;background-position:center top;" width="100%" cellspacing="0" cellpadding="0"> 
           <tr style="border-collapse:collapse;"> 
            <td style="padding:0;Margin:0;" valign="top"> 
             <table class="es-content" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;table-layout:fixed !important;width:100%;" cellspacing="0" cellpadding="0" align="center"> 
               <tr style="border-collapse:collapse;"> 
                <td class="es-adaptive" style="padding:0;Margin:0;" align="center"> 
                 <table class="es-content-body" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;background-color:#EFEFEF;" width="600" cellspacing="0" cellpadding="0" bgcolor="#efefef" align="center"> 
                   <tr style="border-collapse:collapse;"> 
                    <td style="Margin:0;padding-top:10px;padding-bottom:10px;padding-left:40px;padding-right:40px;" align="left"> 
                     <!--[if mso]><table width="520" cellpadding="0" cellspacing="0"><tr><td width="250" valign="top"><![endif]--> 
                     <table class="es-left" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;float:left;" cellspacing="0" cellpadding="0" align="left"> 
                       <tr style="border-collapse:collapse;"> 
                        <td style="padding:0;Margin:0;" width="250" align="left"> 
                         <table style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;" width="100%" cellspacing="0" cellpadding="0"> 
                           <tr style="border-collapse:collapse;"> 
                            <td class="es-infoblock" style="padding:0;Margin:0;line-height:14px;font-size:12px;color:#CCCCCC;" align="left"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:12px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:14px;color:#CCCCCC;">Recover Your QuickCV Password</p> </td> 
                           </tr> 
                         </table> </td> 
                       </tr> 
                     </table> 
                     <!--[if mso]></td><td width="20"></td><td width="250" valign="top"><![endif]--> 
                     <table class="es-right" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;float:right;" cellspacing="0" cellpadding="0" align="right"> 
                       <tr style="border-collapse:collapse;"> 
                        <td style="padding:0;Margin:0;" width="250" align="left"> 
                         <table style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;" width="100%" cellspacing="0" cellpadding="0"> 
                           <tr style="border-collapse:collapse;"> 
                            <td class="es-infoblock" style="padding:0;Margin:0;line-height:14px;font-size:12px;color:#CCCCCC;" align="right"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:12px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:14px;color:#CCCCCC;"><br></p> </td> 
                           </tr> 
                         </table> </td> 
                       </tr> 
                     </table> 
                     <!--[if mso]></td></tr></table><![endif]--> </td> 
                   </tr> 
                 </table> </td> 
               </tr> 
               <tr style="border-collapse:collapse;"> 
                <td style="padding:0;Margin:0;" align="center"> 
                 <table class="es-content-body" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;background-color:#FFFFFF;" width="600" cellspacing="0" cellpadding="0" bgcolor="#ffffff" align="center"> 
                   <tr style="border-collapse:collapse;"> 
                    <td style="Margin:0;padding-top:20px;padding-bottom:20px;padding-left:40px;padding-right:40px;" align="left"> 
                     <table style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;" width="100%" cellspacing="0" cellpadding="0"> 
                       <tr style="border-collapse:collapse;"> 
                        <td style="padding:0;Margin:0;" width="520" valign="top" align="center"> 
                         <table style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;" width="100%" cellspacing="0" cellpadding="0"> 
                           <tr style="border-collapse:collapse;"> 
                            <td style="padding:0;Margin:0;" align="left"> <h2 style="Margin:0;line-height:29px;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:24px;font-style:normal;font-weight:normal;color:#3A832E;">Recover Your QuickCV Password</h2> </td> 
                           </tr> 
                           <tr style="border-collapse:collapse;"> 
                            <td style="padding:0;Margin:0;padding-bottom:10px;" align="left"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><span style="font-size:16px;line-height:24px;">Hi, $name </span></p> </td> 
                           </tr> 
                           <tr style="border-collapse:collapse;"> 
                            <td style="padding:0;Margin:0;" align="left"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">I am Timchosen, I heard you lost your password to QuickCV; I am rather sorry to hear this. I believe you are a careful person and I'd like you to know this can happen to the most careful of us. Not to worry, you should be able to login again by following this simple steps below.</p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">Please use the code:<strong> $code </strong>to verify your account&nbsp; when prompted by the bot during the chat.</p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">After you have created a new password, you should be able to login into your account again</p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p> </td> 
                           </tr> 
                         </table> </td> 
                       </tr> 
                       <tr style="border-collapse:collapse;"> 
                        <td class="es-m-p0r es-m-p20b" style="padding:0;Margin:0;" width="520" align="center"> 
                         <table style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;" width="100%" cellspacing="0" cellpadding="0"> 
                           <tr style="border-collapse:collapse;"> 
                            <td style="padding:10px;Margin:0;" bgcolor="transparent" align="left"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">You can follow and keep up with the latest updates by following me on my social channels</p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><a target="_blank" href="https://twitter.com/timchosen" style="-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:14px;text-decoration:underline;color:#38761D;">Twitter&nbsp;<u> </u></a></p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><a target="_blank" href="https://linkedin.com/in/timchosen" style="-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:14px;text-decoration:underline;color:#38761D;">LinkedIn</a></p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><a target="_blank" href="https://skype.com/timchosen" style="-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:14px;text-decoration:underline;color:#38761D;">Skype @timchosen</a></p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><a target="_blank" href="https://t.me/timchosen" style="-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:14px;text-decoration:underline;color:#38761D;">Telegram</a></p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">Warmest Regards</p> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">Timchosen</p> </td> 
                           </tr> 
                         </table> </td> 
                       </tr> 
                     </table> </td> 
                   </tr> 
                 </table> </td> 
               </tr> 
             </table> </td> 
           </tr> 
         </table> 
        </div>  
       </body>
      </html>

DBD;
      
    
    $this->email->from('robot@quickcv.online', 'Timchosen From QuickCV');
    $this->email->to($email);
    $this->email->subject($subject);
    $this->email->message($body);
    $this->email->set_mailtype('html');
    $this->email->send();
    return TRUE;
  }
  else{
    return FALSE;
  }
  }


 public function reset() {
    $code = $this->input->post('message', true);
    $email_query = $this->db->query("SELECT * FROM users WHERE user_code='$code'");
    $email_result = $email_query->row_array();
    $email = $email_result['user_email'];
    
    $query = $this->db->query("UPDATE users SET user_pswd='$password', user_code=0 WHERE user_email='$email'");
    if($query) {
      return true;
     } 
      else {return false;}
  }

}