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

  public function reset_pass($email) {
    $this->load->helper('string');
    $code = random_string('alnum', 8);
    $data = array('user_code' => $code);
    $where = 'user_email  ="'.$email.'"';
    if ($this->db->update('users', $data, $where)){
    $this->load->library('email');
    $name = $this->db->get_where('users', array('user_email' => $email))->row()->user_name;
    $subject = $name.' Recover Your Easy Football API Password ';

    $body = "";
    
    $this->email->from('robot@easyfootabllapi.com', 'Timchosen From EFA');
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
}